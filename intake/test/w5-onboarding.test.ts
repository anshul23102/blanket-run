// W5: first-time linking, /help, photos and other media, and no personal data in logs.
import { describe, it, expect, vi } from 'vitest';

const logged: string[] = [];
vi.mock('@aws-lambda-powertools/logger', () => ({
  Logger: class { private rec = (...a: unknown[]) => { logged.push(JSON.stringify(a)); };
    warn = this.rec; info = this.rec; error = this.rec; debug = this.rec; },
}));
import { createTelegramHandler, memoryStore, chatKey, type TelegramDeps } from '../src/telegram.js';
import { extractNeed } from '../src/extract.js';
import { echoConverse } from './helpers.js';

const SECRET = 'w5_secret-123';
function setup(over: Partial<TelegramDeps> = {}) {
  const sent: string[] = [];
  const deps: TelegramDeps = {
    getSecret: async () => SECRET,
    telegram: { sendMessage: async (_c, text) => { sent.push(text); }, sendVoice: async () => {}, answerCallback: async () => {}, getFileBytes: async () => new Uint8Array([1]) },
    store: memoryStore(),
    resolveShelterToken: async (t) => (t === 'NS107' ? 'S107' : null),
    saveNeed: async () => ({ id: 'N1' }),
    extract: (text, opts) => extractNeed(text, { converse: echoConverse() }, opts),
    transcribe: async () => '30 कंबल',
    now: () => new Date('2026-12-18T22:00:00Z'),
    ...over,
  };
  return { handler: createTelegramHandler(deps), deps, sent };
}
let n = 900_000;
const ev = (update: unknown) => ({
  version: '2.0', rawPath: '/', rawQueryString: '', isBase64Encoded: false,
  headers: { 'x-telegram-bot-api-secret-token': SECRET }, body: JSON.stringify(update), requestContext: { http: { method: 'POST' } },
}) as never;
const msg = (extra: Record<string, unknown>, id = 7001) => { const u = n++; return { update_id: u, message: { message_id: u, date: 0, chat: { id, type: 'private' }, ...extra } }; };

describe('first-time linking', () => {
  it('a bare /start explains the QR steps in Hindi with 14461 and 112', async () => {
    const h = setup();
    await h.handler(ev(msg({ text: '/start' })));
    expect(h.sent[0]).toMatch(/QR/);
    expect(h.sent[0]).toMatch(/[\u0900-\u097F]/);
    expect(h.sent[0]).toContain('14461');
    expect(h.sent[0]).toContain('112');
    expect(await h.deps.store.getShelter(chatKey(7001))).toBeNull();
  });
  it('a bare /start does not count as a wrong-code try', async () => {
    const h = setup();
    for (let i = 0; i < 6; i++) await h.handler(ev(msg({ text: '/start' })));
    await h.handler(ev(msg({ text: '/start NS107' })));
    expect(await h.deps.store.getShelter(chatKey(7001))).toBe('S107');
  });
  it('linking replies with the three steps, 112 and 14461', async () => {
    const h = setup();
    await h.handler(ev(msg({ text: '/start NS107' })));
    expect(h.sent[0]).toMatch(/जुड़ गया/);
    expect(h.sent[0]).toContain('✅ हाँ');
    expect(h.sent[0]).toContain('112');
    expect(h.sent[0]).toContain('14461');
  });
  it('an unlinked chat is told how to link', async () => {
    const h = setup();
    await h.handler(ev(msg({ text: '30 कंबल' })));
    expect(h.sent[0]).toMatch(/QR/);
  });
});

describe('/help', () => {
  it('works before linking and when addressed to the bot, with 14461 and 112', async () => {
    const h = setup();
    await h.handler(ev(msg({ text: '/help' })));
    await h.handler(ev(msg({ text: '/help@BlanketRunBot' })));
    for (const s of h.sent) { expect(s).toContain('14461'); expect(s).toContain('112'); expect(s).toMatch(/कंबल/); }
    expect(h.sent).toHaveLength(2);
  });
});

describe('photos and other media', () => {
  it.each([['photo', [{ file_id: 'p' }]], ['document', { file_id: 'd' }], ['sticker', { file_id: 's' }], ['location', { latitude: 1, longitude: 2 }]])(
    'a %s from a linked chat gets a clear Hindi reply, no error and no saved need', async (key, value) => {
      const saveNeed = vi.fn(async () => ({ id: 'N' }));
      const h = setup({ saveNeed });
      await h.handler(ev(msg({ text: '/start NS107' })));
      h.sent.length = 0;
      await h.handler(ev(msg({ [key]: value, caption: 'ये देखो' })));
      expect(h.sent).toHaveLength(1);
      expect(h.sent[0]).toMatch(/फ़ोटो/);
      expect(h.sent[0]).toMatch(/कंबल/);
      expect(saveNeed).not.toHaveBeenCalled();
    });
  it('a photo from an unlinked chat says to scan the QR first', async () => {
    const h = setup();
    await h.handler(ev(msg({ photo: [{ file_id: 'p' }] })));
    expect(h.sent[0]).toMatch(/QR/);
  });
});

describe('no personal data in logs', () => {
  it('a failing extractor logs neither the text, the chat id nor the token', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m).mockImplementation((...a: unknown[]) => { logged.push(a.map(String).join(' ')); }));
    try {
      const h = setup({ extract: async () => { throw new Error('boom 9876543210 SECRETWORD'); }, transcribe: async () => { throw new Error('x'); } });
      await h.handler(ev(msg({ text: '/start NS107' }, 555123)));
      await h.handler(ev(msg({ text: 'RAMESH 9876543210 ke liye 30 kambal' }, 555123)));
    } finally { spies.forEach((s) => s.mockRestore()); }
    const all = logged.join('\n');
    expect(all).toContain('extract_failed'); // proves the capture works
    expect(all).not.toMatch(/RAMESH|9876543210|SECRETWORD|555123|NS107/);
  });
});
