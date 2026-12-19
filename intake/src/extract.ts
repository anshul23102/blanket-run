// Turns a caretaker's Hindi/Hinglish/English message into a structured need.
// The model (Bedrock Converse, forced tool use) only proposes; code decides. Every count the
// model returns must be traceable to a number written in the message (numbers.ts), each written
// number can back only one field, and a number attached to people ("40 log") never backs an item.
// Anything else turns into a follow-up question: the bot never invents a count.
import { BedrockRuntimeClient, ConverseCommand, type ConverseCommandInput, type ConverseCommandOutput, type Tool } from '@aws-sdk/client-bedrock-runtime';
import { z } from 'zod';
import { ITEM_TYPES, type Counts, type ItemType, type Need } from '@br/core';
import { itemMentions, numberMentions, type NumberMention } from './numbers.js';
import { followUpFor, type Lang } from './i18n.js';

export type ConverseFn = (input: ConverseCommandInput) => Promise<ConverseCommandOutput>;

export type ExtractResult =
  | { ok: true; counts: Counts; flags: Need['flags']; peopleTonight: number | null; confidence: number }
  | { ok: false; followUp: string; item?: ItemType };

export const MAX_COUNT = 2000;

export const SYSTEM_PROMPT = `You read short messages from caretakers of night shelters for homeless people in Delhi.
Messages are in Hindi (Devanagari), romanised Hindi/Hinglish, or English, often with typos. Call record_need once.

Item words:
- blanket: kambal, kambl, kmbal, कंबल, कम्बल, rajai, रजाई, blanket
- ground_sheet: dari, दरी, chatai, चटाई, tarpaulin, tirpal, तिरपाल, plastic, plastic sheet, mat, ground sheet
- jacket_adult: jacket, sweater, swetar, coat, जैकेट, स्वेटर for adults (badon ke, बड़ों के) or when no age is given
- jacket_child: jacket/sweater for children (bachchon ke, बच्चों के, kids)
- socks: moze, moje, मोज़े, jurab, जुराब, socks (count pairs; "jodi"/"जोड़ी" = pair)
- cap: topi, टोपी, cap, monkey cap
Flags:
- womenChildren: women or children are present (auratein, aurat, mahilayein, mahila, महिलाएँ, औरतें, bachche, bachchon, बच्चे, kids, women)
- elderly: old people are present (buzurg, bujurg, बुज़ुर्ग, budhe, elderly)
- wetNight: rain or wet bedding (baarish, barish, बारिश, geela, गीला, wet, rain)
Rules:
- Put a count in items ONLY if the message writes that number (digits or words: tees = 30, das = 10, do sau = 200) for that item.
- Never guess, never use the number of people as the number of items. If an item is asked for without a number, list it in itemsWithoutCount.
- "do" after a verb (bhej do, de do) means "give", not 2.
- peopleTonight: only if the message states how many people are at the shelter tonight.
- confidence: 0 to 1, how sure you are.`;

const itemProps = Object.fromEntries(ITEM_TYPES.map((i) => [i, { type: 'integer', minimum: 0, maximum: MAX_COUNT }]));

export const RECORD_NEED_TOOL: Tool = {
  toolSpec: {
    name: 'record_need',
    description: 'Record the items a shelter needs tonight, with counts exactly as written in the message.',
    inputSchema: {
      json: {
        type: 'object',
        properties: {
          items: { type: 'object', description: 'Count per item type, only for numbers written in the message.', properties: itemProps },
          itemsWithoutCount: { type: 'array', items: { type: 'string', enum: [...ITEM_TYPES] }, description: 'Items asked for without a number.' },
          womenChildren: { type: 'boolean' },
          elderly: { type: 'boolean' },
          wetNight: { type: 'boolean' },
          peopleTonight: { type: 'integer', minimum: 0, maximum: MAX_COUNT },
          confidence: { type: 'number', minimum: 0, maximum: 1 },
        },
        required: ['items', 'womenChildren', 'elderly', 'wetNight', 'confidence'],
      } as never,
    },
  },
};

const ToolInput = z.object({
  items: z.record(z.string(), z.unknown()).default({}),
  itemsWithoutCount: z.array(z.string()).optional().default([]),
  womenChildren: z.boolean().optional().default(false),
  elderly: z.boolean().optional().default(false),
  wetNight: z.boolean().optional().default(false),
  peopleTonight: z.unknown().optional(),
  confidence: z.number().optional(),
});

const isItem = (s: string): s is ItemType => (ITEM_TYPES as readonly string[]).includes(s);
const validCount = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= MAX_COUNT;

export function bedrockConverse(client?: BedrockRuntimeClient): ConverseFn {
  const c = client ?? new BedrockRuntimeClient({ region: process.env.BEDROCK_REGION ?? 'us-east-1' });
  return (input) => c.send(new ConverseCommand(input));
}

export function buildConverseInput(text: string): ConverseCommandInput {
  return {
    modelId: process.env.BEDROCK_MODEL_ID || 'amazon.nova-lite-v1:0',
    system: [{ text: SYSTEM_PROMPT }],
    messages: [{ role: 'user', content: [{ text }] }],
    toolConfig: { tools: [RECORD_NEED_TOOL], toolChoice: { tool: { name: 'record_need' } } },
    inferenceConfig: { temperature: 0, maxTokens: 400 },
  };
}

/** Take an unused mention with this value whose kind is allowed; prefers the first listed kind. */
function take(mentions: (NumberMention & { used?: boolean })[], value: number, kinds: NumberMention['kind'][]): boolean {
  for (const k of kinds) {
    const m = mentions.find((x) => !x.used && x.value === value && x.kind === k);
    if (m) { m.used = true; return true; }
  }
  return false;
}

const RE_WOMEN_CHILDREN = /aurat|auraten|mahila|bachch|bacche|women|woman|children|child|kids|औरत|महिला|बच्च/i;
const RE_ELDERLY = /buzurg|bujurg|budhe|boodhe|elderly|old people|बुज़ुर्ग|बुजुर्ग|बूढ़े/i;
const RE_WET = /baarish|barish|geela|geeli|rain|wet|बारिश|गीला|गीली/i;

/**
 * Model-free reading for when Bedrock is throttled or down. Only numbers written next to an item
 * word count (same rules as the model path); each item is taken once. Returns null when nothing
 * can be read, so the caller asks the caretaker to type the numbers.
 */
export function fallbackExtract(text: string): ExtractResult | null {
  const { items, people } = itemMentions(text);
  const counts: Counts = {};
  for (const { item, value } of items) {
    if (value <= 0 || value > MAX_COUNT || counts[item] !== undefined) continue;
    counts[item] = value;
  }
  if (!Object.keys(counts).length) return null;
  return {
    ok: true,
    counts,
    flags: { womenChildren: RE_WOMEN_CHILDREN.test(text), elderly: RE_ELDERLY.test(text), wetNight: RE_WET.test(text) },
    peopleTonight: people.length === 1 && people[0]! <= MAX_COUNT ? people[0]! : null,
    confidence: 0.3,
  };
}

export async function extractNeed(text: string, deps: { converse: ConverseFn }, opts: { lang?: Lang } = {}): Promise<ExtractResult> {
  const lang = opts.lang ?? 'hi';
  const ask = (item: ItemType): ExtractResult => ({ ok: false, followUp: followUpFor(item, lang), item });

  let out: ConverseCommandOutput;
  try {
    out = await deps.converse(buildConverseInput(text));
  } catch {
    // Bedrock throttled or down: read "<number> <item word>" without the model, else ask for numbers.
    return fallbackExtract(text) ?? ask('blanket');
  }
  const use = out.output?.message?.content?.find((b) => b.toolUse?.name === 'record_need')?.toolUse;
  const parsed = ToolInput.safeParse(use?.input);
  if (!parsed.success) return ask('blanket');
  const tool = parsed.data;

  const mentions = numberMentions(text) as (NumberMention & { used?: boolean })[];
  const counts: Counts = {};
  for (const [key, raw] of Object.entries(tool.items)) {
    if (!isItem(key)) continue; // unknown item types are ignored, never stored
    if (!validCount(raw)) return ask(key);
    if (raw === 0) continue;
    if (!take(mentions, raw, ['item', 'unknown'])) return ask(key);
    counts[key] = raw;
  }
  const missing = tool.itemsWithoutCount.find((i): i is ItemType => isItem(i) && counts[i] === undefined);
  if (missing) return ask(missing);
  const first = ITEM_TYPES.find((i) => counts[i]);
  if (!first) return ask('blanket');

  let peopleTonight: number | null = null;
  if (validCount(tool.peopleTonight) && take(mentions, tool.peopleTonight, ['people', 'unknown'])) peopleTonight = tool.peopleTonight;

  const confidence = Math.min(1, Math.max(0, typeof tool.confidence === 'number' && Number.isFinite(tool.confidence) ? tool.confidence : 0.5));
  return {
    ok: true,
    counts,
    flags: { womenChildren: tool.womenChildren, elderly: tool.elderly, wetNight: tool.wetNight },
    peopleTonight,
    confidence,
  };
}
