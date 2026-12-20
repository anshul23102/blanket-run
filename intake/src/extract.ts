// Turns a caretaker's Hindi/Hinglish/English message into a structured need.
// The model (Bedrock Converse, forced tool use) only proposes; code decides. Every count the
// model returns must be traceable to a number written in the message (numbers.ts), each written
// number can back only one field, and a number attached to people ("40 log") never backs an item.
// Anything else turns into a follow-up question: the bot never invents a count.
import { BedrockRuntimeClient, ConverseCommand, type ConverseCommandInput, type ConverseCommandOutput, type Tool } from '@aws-sdk/client-bedrock-runtime';
import * as z from 'zod'; // namespace import so esbuild can drop zod's unused locales
import { ITEM_TYPES, type Counts, type ItemType, type Need } from '@br/core';
import { firstItemIn, itemMentions, itemsNamedIn, numberMentions, type NumberMention } from './numbers.js';
import { followUpFor, type Lang } from './i18n.js';

export type ConverseFn = (input: ConverseCommandInput) => Promise<ConverseCommandOutput>;

export type ExtractResult =
  | { ok: true; counts: Counts; flags: Need['flags']; peopleTonight: number | null; confidence: number }
  | { ok: false; followUp: string; item?: ItemType };

export const MAX_COUNT = 2000;

export const SYSTEM_PROMPT = `You read short messages from caretakers of night shelters for homeless people in Delhi.
Messages are in Hindi (Devanagari), romanised Hindi/Hinglish, or English, often with typos. Call record_need once.

Item words (use exactly these ids):
- blanket: kambal, kambl, kmbal, कंबल, कम्बल, rajai, रजाई, blanket
- ground_sheet: dari, दरी, chatai, चटाई, tarpaulin, tirpal, तिरपाल, plastic, plastic sheet, mat, ground sheet
- jacket_adult: jacket, coat, जैकेट, for adults or when no age is given
- jacket_child: a JACKET for children (bachchon ke, बच्चों के, kids)
- sweater: sweater, swetar, स्वेटर, of ANY age (a sweater is always "sweater", never a jacket id)
- socks: moze, moje, मोज़े, jurab, जुराब, socks (count pairs; "jodi"/"जोड़ी" = pair)
- cap: topi, टोपी, cap, monkey cap
- shawl: shawl, shaal, chadar, chaddar, शॉल, शाल, चादर
- gloves: gloves, dastane, दस्ताने
- sleeping_bag: sleeping bag, स्लीपिंग बैग
- child_blanket: a blanket for children (bachchon ka kambal, bachchon ke liye kambal, बच्चों का कंबल, kids blanket); a blanket with no mention of children is blanket
- hot_tea: chai, chaay, tea, garam chai, चाय, गरम चाय (count cups or servings)
- hot_meal: garam khana, khana, bhojan, meal, food, dinner, खाना, गरम खाना, भोजन (count plates, thali or servings)
- biscuits: biscuit, biskut, parle-g, बिस्कुट (count packets)
- mask: mask, मास्क
- sanitary_pads: sanitary pad, pad, pads, napkin, सैनिटरी पैड, पैड (count packets or pieces)
- soap: sabun, soap, साबुन
There are no other items: ignore requests for anything else (medicine, money, furniture) and never invent an id.
Only include an item in items or itemsWithoutCount if the message itself names it. Leave every other item out (do not write 0).
Flags:
- womenChildren: women or children are present (auratein, aurat, mahilayein, mahila, महिलाएँ, औरतें, bachche, bachchon, बच्चे, kids, women)
- elderly: old people are present (buzurg, bujurg, बुज़ुर्ग, budhe, elderly)
- wetNight: rain or wet bedding (baarish, barish, बारिश, geela, गीला, wet, rain)
Rules:
- Put a count in items ONLY if the message writes that number (digits or words: tees = 30, das = 10, do sau = 200) for that item.
- Never guess, never use the number of people as the number of items. If an item is asked for without a number, list it in itemsWithoutCount.
- "do" after a verb (bhej do, de do) means "give", not 2.
- A number next to people (40 log, 15 auraten, 8 bachche, 3 buzurg) is NOT an item count. "50 log ka khana chahiye" has no item count: put hot_meal in itemsWithoutCount.
- A bare item word ("chai chahiye") with no number goes in itemsWithoutCount, with no count in items.
- peopleTonight: only if the message states how many people are at the shelter tonight.
- confidence: 0 to 1, how sure you are.

Examples (message -> record_need):
"tees kambal aur das bachche" -> items {blanket:30}, womenChildren true (10 is people, not an item)
"bachchon ke liye 12 kambal aur 10 topi" -> items {child_blanket:12, cap:10}, womenChildren true
"20 chai chahiye" -> items {hot_tea:20}
"chai chahiye" -> items {}, itemsWithoutCount [hot_tea]
"50 log hain, garam khana chahiye" -> items {}, itemsWithoutCount [hot_meal], peopleTonight 50
"teen sau kambal" -> items {blanket:300}
"bachon ke liye 12 sweater aur badon ke liye 20 jacket" -> items {sweater:12, jacket_adult:20}, womenChildren true
"kambal bees, chatai das" -> items {blanket:20, ground_sheet:10}`;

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
  const c = client ?? new BedrockRuntimeClient({ region: process.env.BEDROCK_REGION ?? 'us-east-1', maxAttempts: 2, requestHandler: { connectionTimeout: 3_000, requestTimeout: 20_000 } });
  return (input) => c.send(new ConverseCommand(input));
}

const KIND_WORDS: Record<NumberMention['kind'], string> = {
  item: 'an item count', people: 'a count of people, NOT an item', other: 'not an item (time, temperature, date, id)', unknown: 'unclear',
};
/** Tells the model which numbers the code found in the message, so it copies them instead of re-reading them. */
export function numberHint(text: string): string {
  const ms = numberMentions(text);
  if (!ms.length) return 'Numbers found by code: none. No item can have a count; list the named items in itemsWithoutCount.';
  return `Numbers found by code, in order: ${ms.map((m) => `${m.value} (${KIND_WORDS[m.kind]})`).join('; ')}. Item counts must come from these numbers.`;
}

export function buildConverseInput(text: string): ConverseCommandInput {
  return {
    modelId: process.env.BEDROCK_MODEL_ID || 'amazon.nova-lite-v1:0',
    system: [{ text: SYSTEM_PROMPT }],
    messages: [{ role: 'user', content: [{ text }, { text: numberHint(text) }] }],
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
  /** When nothing was read, ask about the first item the caretaker named (blankets if none). */
  const askFirstNamed = (): ExtractResult => ask(firstItemIn(text) ?? 'blanket');

  let out: ConverseCommandOutput;
  try {
    out = await deps.converse(buildConverseInput(text));
  } catch {
    // Bedrock throttled or down: read "<number> <item word>" without the model, else ask for numbers.
    return fallbackExtract(text) ?? askFirstNamed();
  }
  const use = out.output?.message?.content?.find((b) => b.toolUse?.name === 'record_need')?.toolUse;
  const parsed = ToolInput.safeParse(use?.input);
  if (!parsed.success) return askFirstNamed();
  const tool = parsed.data;

  const mentions = numberMentions(text) as (NumberMention & { used?: boolean })[];
  const named = itemsNamedIn(text);
  const counts: Counts = {};
  for (const [key, raw] of Object.entries(tool.items)) {
    if (!isItem(key)) continue; // unknown item types are ignored, never stored
    if (!validCount(raw)) return ask(key);
    if (raw === 0) continue;
    if (take(mentions, raw, ['item', 'unknown'])) { counts[key] = raw; continue; }
    // The number is not a written item count, so it is never stored. If the message never names this
    // item and the number is a people count ("das bachche" read as 10 jackets), it is a model slip:
    // drop it. Otherwise (a changed or reused number for an item that was named) ask.
    if (!named.has(key) && mentions.some((m) => !m.used && m.value === raw && m.kind === 'people')) continue;
    return ask(key);
  }
  // Only items the message names can be "asked for without a number"; Nova Lite sometimes lists every id.
  const missingAll = tool.itemsWithoutCount.filter((i): i is ItemType => isItem(i) && counts[i] === undefined);
  const missing = named.size ? missingAll.find((i) => named.has(i)) : missingAll[0];
  if (missing) return ask(missing);
  const first = ITEM_TYPES.find((i) => counts[i]);
  if (!first) return askFirstNamed();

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
