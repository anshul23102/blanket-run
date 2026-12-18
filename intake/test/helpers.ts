import type { ConverseCommandInput, ConverseCommandOutput } from '@aws-sdk/client-bedrock-runtime';
import fixtures from './fixtures/messages.json' with { type: 'json' };
import type { ItemType } from '@br/core';

export interface FixtureExpectOk {
  ok: true;
  counts: Partial<Record<ItemType, number>>;
  flags: { womenChildren: boolean; elderly: boolean; wetNight: boolean };
  peopleTonight: number | null;
}
export interface FixtureExpectAsk { ok: false; missing: ItemType }
export interface Fixture { id: string; lang: string; text: string; expect: FixtureExpectOk | FixtureExpectAsk }

export const FIXTURES = fixtures.messages as Fixture[];

/** Build a Converse response whose only content block is a record_need tool call. */
export function toolResponse(input: Record<string, unknown>): ConverseCommandOutput {
  return {
    $metadata: {},
    stopReason: 'tool_use',
    output: { message: { role: 'assistant', content: [{ toolUse: { toolUseId: 'tool-1', name: 'record_need', input: input as never } }] } },
    usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
    metrics: { latencyMs: 1 },
  } as ConverseCommandOutput;
}

/** What a perfect model would answer for a fixture. */
export function idealToolInput(f: Fixture): Record<string, unknown> {
  if (f.expect.ok) {
    return {
      items: f.expect.counts,
      itemsWithoutCount: [],
      ...f.expect.flags,
      ...(f.expect.peopleTonight === null ? {} : { peopleTonight: f.expect.peopleTonight }),
      confidence: 0.9,
    };
  }
  return { items: {}, itemsWithoutCount: [f.expect.missing], womenChildren: false, elderly: false, wetNight: false, confidence: 0.4 };
}

/** Deterministic fake model: echoes the fixture's expected answer for the user text it is given. */
export function echoConverse() {
  const calls: ConverseCommandInput[] = [];
  const fn = async (input: ConverseCommandInput): Promise<ConverseCommandOutput> => {
    calls.push(input);
    const text = input.messages?.[0]?.content?.[0]?.text ?? '';
    const f = FIXTURES.find((x) => x.text === text);
    if (!f) throw new Error('no fixture for text');
    return toolResponse(idealToolInput(f));
  };
  return Object.assign(fn, { calls });
}

/** A fake model that always returns the given tool input, whatever the text. */
export function fixedConverse(input: Record<string, unknown>) {
  return async (): Promise<ConverseCommandOutput> => toolResponse(input);
}
