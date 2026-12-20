// H2: a chat that is not linked can try the bot. It reads the message with the same extraction and
// number checks, replies with what it understood, and writes nothing.
import { describe, it, expect, vi } from 'vitest';

const logged: string[] = [];
vi.mock('@aws-lambda-powertools/logger', () => ({
  Logger: class { private rec = (...a: unknown[]) => { logged.push(JSON.stringify(a)); };
    warn = this.rec; info = this.rec; error = this.rec; debug = this.rec; },
}));
import { createTelegramHandler, memoryStore, chatKey, type TelegramDeps } from '../src/telegram.js';
import { extractNeed } from '../src/extract.js';
import { fixedConverse } from './helpers.js';

const SECRET = 'h2_secret-123';
const TEXT = '30 kambal chahiye, 8 bachche hain';

function setup(model: Record<string, unknown>, over: Partial<TelegramDeps> = {}) {
  const sent: { text: string; buttons: unknown }[] = [];
  const saves: unknown[] = [];
  const store = memoryStore();
  const writes: string[] = [];
  const spy = { ...store,
    setShelter: async (...a: Parameters<typeof store.setShelter>) => { writes.push('setShelter'); return store.setShelter(...a); },
    setSession: async (...a: Parameters<typeof store.setSession>) => { writes.push('setSession'); return store.setSession(...a); } };
  const deps: TelegramDeps = {
    getSecret: async () => SECRET,
    telegram: { sendMessage: async (_c, text, o) => { sent.push({ text, buttons: o?.buttons }); }, sendVoice: async () => {}, answerCallback: async () => {}, getFileBytes: async () => new Uint8Array([1]) },
    store: spy,
    resolveShelterToken: async () => null,
    saveNeed: async (i) => { saves.push(i); return { id: 'N1' }; },
    extract: (text, opts) => extractNeed(text, { converse: fixedConverse(model) }, opts),
    transcribe: async () => '',
    now: () => new Date('2026-12-18T22:00:00Z'),
    ...over,
  };
  return { handler: createTelegramHandler(deps), sent, saves, writes, store };
}
let n = 700_000;
const ev = (text: string) => { const u = n++; return ({
  version: '2.0', rawPath: '/', rawQueryString: '', isBase64Encoded: false,
  headers: { 'x-telegram-bot-api-secret-token': SECRET },
  body: JSON.stringify({ update_id: u, message: { message_id: u, date: 0, chat: { id: 8123, type: 'private' }, text } }),
  requestContext: { http: { method: 'POST' } },
}) as never; };

describe('demo reply for an unlinked chat', () => {
  const ok = { items: { blanket: 30 }, itemsWithoutCount: [], womenChildren: true, elderly: false, wetNight: false, confidence: 0.9 };

  it('shows what was understood, says nothing was saved, gives the link steps, and writes nothing', async () => {
    const h = setup(ok);
    await h.handler(ev(TEXT));
    expect(h.sent).toHaveLength(1);
    const m = h.sent[0]!;
    expect(m.text).toContain('कंबल: 30');
    expect(m.text).toMatch(/कुछ भी दर्ज नहीं/);
    expect(m.text).toMatch(/NOTHING was saved/);
    expect(m.text).toMatch(/QR/);
    expect(m.text).toContain('/start');
    expect(m.buttons).toBeUndefined(); // no yes button: there is nothing to confirm
    expect(h.saves).toHaveLength(0);
    expect(h.writes).toHaveLength(0);
    expect(await h.store.getShelter(chatKey(8123))).toBeNull();
    expect(await h.store.getSession(chatKey(8123))).toBeNull();
  });

  it('keeps the number check: a count the model invented is not shown', async () => {
    const h = setup({ ...ok, items: { blanket: 99 } });
    await h.handler(ev(TEXT));
    const text = h.sent[0]!.text;
    expect(text).not.toContain('99');
    expect(text).toMatch(/दर्ज नहीं हुआ/);
    expect(h.saves).toHaveLength(0);
    expect(h.writes).toHaveLength(0);
  });

  it('a count that is shown is always in the message', async () => {
    const h = setup(ok);
    await h.handler(ev(TEXT));
    for (const num of h.sent[0]!.text.match(/\d+/g) ?? []) {
      if (['112', '14461', '1', '2', '3'].includes(num)) continue;
      expect(TEXT).toContain(num);
    }
  });

  it('a model failure still tells the chat how to link and saves nothing', async () => {
    const h = setup(ok, { extract: async () => { throw new Error('bedrock down'); } });
    await h.handler(ev(TEXT));
    expect(h.sent[0]!.text).toContain('/start');
    expect(h.saves).toHaveLength(0);
  });

  it('logs no message text, chat id or counts', async () => {
    logged.length = 0;
    const h = setup(ok, { extract: async () => { throw new Error('boom 30 kambal 8123'); } });
    await h.handler(ev(TEXT));
    const all = logged.join('');
    expect(all).not.toMatch(/kambal|8123|bachche/);
  });
});

describe('demo cost caps (security)', () => {
  const model = { items: { blanket: 30 }, womenChildren: false, elderly: false, wetNight: false, confidence: 0.9 };
  it('stops calling the model after 6 demo messages per chat per hour', async () => {
    const extract = vi.fn(async () => ({ ok: false as const, followUp: 'q' }));
    const { handler, sent } = setup(model, { extract });
    for (let i = 0; i < 10; i++) await handler(ev(TEXT));
    expect(extract).toHaveBeenCalledTimes(6);
    expect(sent.length).toBe(7); // six demo replies and one "too many messages"
  });
  it('stops calling the model for all unlinked chats past the global hourly budget', async () => {
    const extract = vi.fn(async () => ({ ok: false as const, followUp: 'q' }));
    const { handler, store } = setup(model, { extract });
    const hour = Math.floor(new Date('2026-12-18T22:00:00Z').getTime() / 3_600_000);
    for (let i = 0; i < 150; i++) await store.addCount('all-chats', `demo:${hour}`, 7200);
    await handler(ev(TEXT));
    expect(extract).not.toHaveBeenCalled();
  });
});
