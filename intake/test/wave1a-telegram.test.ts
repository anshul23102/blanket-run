// Wave 1A: Telegram fast-ack + SQS for voice, per-chat limits, /start try-limit, 60 s voice cap,
// peppered chat keys, and the deterministic fallback when Bedrock fails.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createTelegramHandler, createTelegramWorker, memoryStore, chatKey, setChatPepper, type TelegramDeps } from '../src/telegram.js';
import { extractNeed, fallbackExtract } from '../src/extract.js';
import { echoConverse } from './helpers.js';

const SECRET = 'test_secret-123';
let clock = new Date('2026-12-18T22:00:00Z');

function setup(over: Partial<TelegramDeps> = {}) {
  const sent: { chatId: number; text: string }[] = [];
  const downloads: string[] = [];
  const transcribed: string[] = [];
  const queue: string[] = [];
  const converse = echoConverse();
  const deps: TelegramDeps = {
    getSecret: async () => SECRET,
    telegram: {
      sendMessage: async (chatId, text) => { sent.push({ chatId, text }); },
      sendVoice: async () => {},
      answerCallback: async () => {},
      getFileBytes: async (f) => { downloads.push(f); return new Uint8Array([1]); },
    },
    store: memoryStore(),
    resolveShelterToken: async (token) => (token === 'NS107' ? 'S107' : null),
    saveNeed: async () => ({ id: 'N1' }),
    extract: (text, opts) => extractNeed(text, { converse }, opts),
    transcribe: async (_b, o) => { transcribed.push(o.id); return '30 कंबल चाहिए'; },
    now: () => clock,
    ...over,
  };
  return { handler: createTelegramHandler(deps), worker: createTelegramWorker(deps), deps, sent, downloads, transcribed, queue, converse };
}

let n = 50_000;
const ev = (update: unknown) => ({
  version: '2.0', rawPath: '/', rawQueryString: '', isBase64Encoded: false,
  headers: { 'x-telegram-bot-api-secret-token': SECRET }, body: JSON.stringify(update), requestContext: { http: { method: 'POST' } },
}) as never;
const chat = (id = 42) => ({ id, type: 'private' });
const text = (t: string, id = 42) => { const u = n++; return { update_id: u, message: { message_id: u, date: 0, chat: chat(id), text: t } }; };
const voice = (duration: number, id = 42) => { const u = n++; return { update_id: u, message: { message_id: u, date: 0, chat: chat(id), voice: { file_id: `f${u}`, duration } } }; };

beforeEach(() => { n += 1000; clock = new Date('2026-12-18T22:00:00Z'); });

describe('/start try-limit', () => {
  it('after 5 bad tries in an hour, even a good code is refused; an hour later it works', async () => {
    const h = setup();
    for (let i = 0; i < 5; i++) await h.handler(ev(text('/start WRONG1')));
    await h.handler(ev(text('/start NS107')));
    expect(await h.deps.store.getShelter(chatKey(42))).toBeNull();
    expect(h.sent.at(-1)!.text).toMatch(/बहुत बार|too many/i);
    clock = new Date(clock.getTime() + 61 * 60_000);
    await h.handler(ev(text('/start NS107')));
    expect(await h.deps.store.getShelter(chatKey(42))).toBe('S107');
  });
  it('one chat being locked out does not affect another', async () => {
    const h = setup();
    for (let i = 0; i < 6; i++) await h.handler(ev(text('/start WRONG1', 1)));
    await h.handler(ev(text('/start NS107', 2)));
    expect(await h.deps.store.getShelter(chatKey(2))).toBe('S107');
  });
});

describe('per-chat message limits', () => {
  it('20 messages an hour, then a single polite refusal and no model calls', async () => {
    const h = setup();
    await h.handler(ev(text('/start NS107')));
    for (let i = 0; i < 25; i++) await h.handler(ev(text('30 कंबल चाहिए')));
    expect(h.converse.calls.length).toBeLessThanOrEqual(19);
    const refusals = h.sent.filter((s) => /बहुत ज़्यादा|too many/i.test(s.text));
    expect(refusals).toHaveLength(1);
  });
  it('5 voice notes an hour', async () => {
    const h = setup();
    await h.handler(ev(text('/start NS107')));
    for (let i = 0; i < 8; i++) await h.handler(ev(voice(5)));
    expect(h.downloads.length).toBe(5);
  });
});

describe('voice notes', () => {
  it('rejects a note longer than 60 s before downloading it', async () => {
    const h = setup();
    await h.handler(ev(text('/start NS107')));
    await h.handler(ev(voice(61)));
    expect(h.downloads).toHaveLength(0);
    expect(h.sent.at(-1)!.text).toMatch(/60/);
    await h.handler(ev(voice(60)));
    expect(h.downloads).toHaveLength(1);
  });
  it('with a queue: answers 200 at once and enqueues; the worker does the slow part', async () => {
    const queue: string[] = [];
    const h = setup({ enqueue: async (body) => { queue.push(body); } });
    await h.handler(ev(text('/start NS107')));
    const r = await h.handler(ev(voice(8)));
    expect(r).toMatchObject({ statusCode: 200 });
    expect(queue).toHaveLength(1);
    expect(h.transcribed).toHaveLength(0);
    expect(h.downloads).toHaveLength(0);
    const res = await h.worker({ Records: queue.map((body, i) => ({ messageId: `m${i}`, body })) } as never);
    expect(h.transcribed).toHaveLength(1);
    expect(h.sent.at(-1)!.text).toContain('30');
    expect(res.batchItemFailures).toEqual([]);
  });
  it('text messages are never queued', async () => {
    const queue: string[] = [];
    const h = setup({ enqueue: async (b) => { queue.push(b); } });
    await h.handler(ev(text('/start NS107')));
    await h.handler(ev(text('30 कंबल चाहिए')));
    expect(queue).toHaveLength(0);
    expect(h.converse.calls).toHaveLength(1);
  });
  it('an unlinked chat is told to link first, not queued', async () => {
    const queue: string[] = [];
    const h = setup({ enqueue: async (b) => { queue.push(b); } });
    await h.handler(ev(voice(8)));
    expect(queue).toHaveLength(0);
    expect(h.sent.at(-1)!.text).toContain('/start');
  });
  it('falls back to inline processing when the queue is down', async () => {
    const h = setup({ enqueue: async () => { throw new Error('sqs down'); } });
    await h.handler(ev(text('/start NS107')));
    await h.handler(ev(voice(8)));
    expect(h.transcribed).toHaveLength(1);
  });
  it('the worker reports a malformed record as a failure only if it cannot be parsed', async () => {
    const h = setup();
    const res = await h.worker({ Records: [{ messageId: 'bad', body: '{nope' }] } as never);
    expect(res.batchItemFailures).toEqual([]); // a body that never parses is dropped, not retried forever
  });
});

describe('chat key pepper', () => {
  afterEach(() => setChatPepper(undefined));
  it('a different pepper gives a different key', () => {
    const a = chatKey(42);
    setChatPepper('pepper-from-ssm');
    expect(chatKey(42)).not.toBe(a);
  });
});

describe('when Bedrock is down', () => {
  const failing = async () => { throw new Error('ThrottlingException'); };
  it('reads "<number> <item word>" deterministically', async () => {
    const r = await extractNeed('30 kambal aur 10 dari chahiye', { converse: failing as never }, { lang: 'hi' });
    expect(r).toMatchObject({ ok: true, counts: { blanket: 30, ground_sheet: 10 } });
  });
  it('does not count people as items', async () => {
    const r = await extractNeed('40 log hain, 25 कंबल', { converse: failing as never }, { lang: 'hi' });
    expect(r).toMatchObject({ ok: true, counts: { blanket: 25 }, peopleTonight: 40 });
  });
  it('asks to type the numbers when nothing can be read', async () => {
    const r = await extractNeed('kambal chahiye', { converse: failing as never }, { lang: 'hi' });
    expect(r.ok).toBe(false);
  });
  it('fallbackExtract is pure and never invents a count', () => {
    expect(fallbackExtract('hello')).toBeNull();
    expect(fallbackExtract('12 socks')).toMatchObject({ ok: true, counts: { socks: 12 } });
  });
  it('the telegram handler still gives a confirm card', async () => {
    const h = setup({ extract: (t, o) => extractNeed(t, { converse: failing as never }, o) });
    await h.handler(ev(text('/start NS107')));
    await h.handler(ev(text('30 कंबल')));
    expect(h.sent.at(-1)!.text).toContain('30');
  });
});
