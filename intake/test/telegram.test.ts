import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createTelegramHandler, memoryStore, type TelegramDeps, type SaveNeedInput } from '../src/telegram.js';
import { extractNeed } from '../src/extract.js';
import { echoConverse } from './helpers.js';

const SECRET = 'test_secret-123';

interface Sent { chatId: number; text: string; buttons?: { text: string; data: string }[][] }

function setup(over: Partial<TelegramDeps> = {}) {
  const sent: Sent[] = [];
  const voices: number[] = [];
  const answered: string[] = [];
  const saved: SaveNeedInput[] = [];
  const savedKeys = new Map<string, { id: string }>();
  const converse = echoConverse();
  const deps: TelegramDeps = {
    getSecret: async () => SECRET,
    telegram: {
      sendMessage: async (chatId, text, opts) => { sent.push({ chatId, text, buttons: opts?.buttons }); },
      sendVoice: async (chatId) => { voices.push(chatId); },
      answerCallback: async (id) => { answered.push(id); },
      getFileBytes: async () => new Uint8Array([1, 2, 3]),
    },
    store: memoryStore(),
    resolveShelterToken: async (token) => (token === 'NS107' ? 'S107' : null),
    saveNeed: async (input) => {
      // a repo that is itself idempotent on idempotencyKey
      const prior = savedKeys.get(input.idempotencyKey);
      if (prior) return prior;
      saved.push(input);
      const r = { id: `N${saved.length}` };
      savedKeys.set(input.idempotencyKey, r);
      return r;
    },
    extract: (text, opts) => extractNeed(text, { converse }, opts),
    transcribe: async () => '30 कंबल चाहिए',
    speak: async () => new Uint8Array([9]),
    now: () => new Date('2026-12-18T22:00:00Z'),
    ...over,
  };
  return { handler: createTelegramHandler(deps), deps, sent, voices, answered, saved, converse };
}

let nextUpdate = 1000;
function ev(update: unknown, secret: string | null = SECRET) {
  return {
    version: '2.0', rawPath: '/', rawQueryString: '', isBase64Encoded: false,
    headers: secret === null ? {} : { 'x-telegram-bot-api-secret-token': secret },
    body: JSON.stringify(update),
    requestContext: { http: { method: 'POST' } },
  } as never;
}
const chat = { id: 42, type: 'private' };
function textUpdate(text: string, update_id = nextUpdate++) {
  return { update_id, message: { message_id: update_id, date: 0, chat, from: { id: 42, is_bot: false, first_name: 'x', language_code: 'hi' }, text } };
}
function callbackUpdate(data: string, update_id = nextUpdate++) {
  return { update_id, callback_query: { id: `cb${update_id}`, from: { id: 42 }, message: { message_id: 1, chat }, data } };
}
function voiceUpdate(update_id = nextUpdate++) {
  return { update_id, message: { message_id: update_id, date: 0, chat, voice: { file_id: 'f1', duration: 4, mime_type: 'audio/ogg' } } };
}
async function link(h: ReturnType<typeof setup>) {
  await h.handler(ev(textUpdate('/start NS107')));
}

describe('telegramHandler', () => {
  beforeEach(() => { nextUpdate += 100; });

  it('returns 401 for a wrong secret and does nothing else (plan case)', async () => {
    const h = setup();
    const r = await h.handler(ev(textUpdate('30 कंबल चाहिए'), 'wrong'));
    expect(r).toMatchObject({ statusCode: 401 });
    expect(h.sent).toEqual([]);
    expect(h.converse.calls).toHaveLength(0);
  });

  it('returns 401 when the secret header is missing', async () => {
    const h = setup();
    expect(await h.handler(ev(textUpdate('hi'), null))).toMatchObject({ statusCode: 401 });
  });

  it('returns 401 when the configured secret is empty', async () => {
    const h = setup({ getSecret: async () => '' });
    expect(await h.handler(ev(textUpdate('hi'), ''))).toMatchObject({ statusCode: 401 });
  });

  it('/start <token> links the chat to a shelter', async () => {
    const h = setup();
    const r = await h.handler(ev(textUpdate('/start NS107')));
    expect(r).toMatchObject({ statusCode: 200 });
    expect(h.sent.at(-1)!.text).toContain('14461');
    expect(await h.deps.store.getShelter(await keyFor(h, 42))).toBe('S107');
  });

  it('/start with an unknown token does not link', async () => {
    const h = setup();
    await h.handler(ev(textUpdate('/start NOPE')));
    expect(await h.deps.store.getShelter(await keyFor(h, 42))).toBeNull();
    expect(h.sent.at(-1)!.text).toMatch(/कोड/);
  });

  it('an unlinked chat gets a demo reply that says nothing was saved and how to link', async () => {
    const h = setup();
    await h.handler(ev(textUpdate('30 कंबल चाहिए')));
    expect(h.sent.at(-1)!.text).toContain('/start');
    expect(h.sent.at(-1)!.text).toMatch(/कुछ भी दर्ज नहीं/);
  });

  it('a text need gets a confirm card with ✅ हाँ / ✏️ बदलें', async () => {
    const h = setup();
    await link(h);
    await h.handler(ev(textUpdate('30 कंबल चाहिए')));
    const card = h.sent.at(-1)!;
    expect(card.text).toContain('30');
    expect(card.text).toContain('कंबल');
    expect(card.buttons?.[0]?.map((b) => b.text)).toEqual(['✅ हाँ', '✏️ बदलें']);
    expect(h.saved).toHaveLength(0);
    expect(h.voices).toEqual([42]);
  });

  it('the confirm callback creates exactly one need, even when Telegram retries the update (plan case)', async () => {
    const h = setup();
    await link(h);
    await h.handler(ev(textUpdate('Bhaiya aaj raat 40 kambal chahiye, 60 log hain shelter mein')));
    const ok = h.sent.at(-1)!.buttons![0]![0]!.data;
    const cb = callbackUpdate(ok);
    await h.handler(ev(cb));
    await h.handler(ev(cb)); // same update_id: Telegram retry
    expect(h.saved).toHaveLength(1);
    expect(h.saved[0]).toMatchObject({ shelterId: 'S107', requested: { blanket: 40 }, peopleTonight: 60, source: 'telegram' });
    expect(h.saved[0]!.idempotencyKey).toMatch(/^tg-\d+$/);
    expect(h.sent.at(-1)!.text).toContain('ज़रूरत हो तो 14461 पर फ़ोन करें।');
  });

  it('a double tap on ✅ (two update_ids) still creates one need', async () => {
    const h = setup();
    await link(h);
    await h.handler(ev(textUpdate('30 कंबल चाहिए')));
    const ok = h.sent.at(-1)!.buttons![0]![0]!.data;
    await h.handler(ev(callbackUpdate(ok)));
    await h.handler(ev(callbackUpdate(ok)));
    expect(h.saved).toHaveLength(1);
    expect(h.answered.length).toBe(2);
  });

  it('✏️ बदलें drops the pending need and asks again', async () => {
    const h = setup();
    await link(h);
    await h.handler(ev(textUpdate('30 कंबल चाहिए')));
    const [ok, edit] = h.sent.at(-1)!.buttons![0]!.map((b) => b.data);
    await h.handler(ev(callbackUpdate(edit!)));
    await h.handler(ev(callbackUpdate(ok!)));
    expect(h.saved).toHaveLength(0);
  });

  it('a message without a number gets a follow-up, and the reply number completes it', async () => {
    const h = setup({ extract: undefined });
    const calls: string[] = [];
    h.deps.extract = async (text, opts) => {
      calls.push(text);
      if (text === 'कंबल चाहिए') return { ok: false, followUp: 'कितने कंबल चाहिए?', item: 'blanket' };
      return { ok: true, counts: { blanket: 30 }, flags: { womenChildren: false, elderly: false, wetNight: false }, peopleTonight: null, confidence: 0.9 };
    };
    const handler = createTelegramHandler(h.deps);
    await handler(ev(textUpdate('/start NS107')));
    await handler(ev(textUpdate('कंबल चाहिए')));
    expect(h.sent.at(-1)!.text).toContain('कितने कंबल चाहिए?');
    await handler(ev(textUpdate('30')));
    expect(calls.at(-1)).toBe('कंबल चाहिए\n30 कंबल');
    expect(h.sent.at(-1)!.buttons).toBeDefined();
  });

  it('after "how many plates?", a bare "50" answers for the plates and is not asked again', async () => {
    const h = setup({ extract: undefined });
    const calls: string[] = [];
    h.deps.extract = async (text) => {
      calls.push(text);
      if (!text.includes('\n')) return { ok: false, followUp: 'गरम खाने की कितनी थाली चाहिए?', item: 'hot_meal' };
      return { ok: true, counts: { hot_meal: 50 }, flags: { womenChildren: false, elderly: false, wetNight: false }, peopleTonight: 50, confidence: 0.9 };
    };
    const handler = createTelegramHandler(h.deps);
    await handler(ev(textUpdate('/start NS107')));
    await handler(ev(textUpdate('50 log ka khana chahiye')));
    expect(h.sent.at(-1)!.text).toContain('कितनी थाली');
    await handler(ev(textUpdate('५०')));
    expect(calls.at(-1)).toBe('50 log ka khana chahiye\n50 गरम खाना (थाली)');
    expect(h.sent.at(-1)!.buttons).toBeDefined();
  });

  it('a voice note is transcribed and follows the same path, saved as source voice', async () => {
    const h = setup();
    await link(h);
    await h.handler(ev(voiceUpdate()));
    const card = h.sent.at(-1)!;
    expect(card.text).toContain('30');
    await h.handler(ev(callbackUpdate(card.buttons![0]![0]!.data)));
    expect(h.saved[0]).toMatchObject({ source: 'voice', requested: { blanket: 30 } });
  });

  it('an empty transcript asks the caretaker to type instead', async () => {
    const h = setup({ transcribe: async () => '' });
    await link(h);
    await h.handler(ev(voiceUpdate()));
    expect(h.converse.calls).toHaveLength(0);
    expect(h.sent.at(-1)!.text).toMatch(/लिख/);
  });

  it('keeps working when Polly fails', async () => {
    const h = setup({ speak: async () => { throw new Error('polly down'); } });
    await link(h);
    const r = await h.handler(ev(textUpdate('30 कंबल चाहिए')));
    expect(r).toMatchObject({ statusCode: 200 });
    expect(h.sent.at(-1)!.buttons).toBeDefined();
  });

  it('replies in English to an English message', async () => {
    const h = setup();
    await link(h);
    await h.handler(ev(textUpdate('Need 50 blankets and 20 ground sheets tonight, 3 elderly men are sick')));
    const card = h.sent.at(-1)!;
    expect(card.text).toContain('Blankets');
    expect(card.buttons?.[0]?.map((b) => b.text)).toEqual(['✅ Yes', '✏️ Change']);
  });

  it('answers 200 to malformed bodies so Telegram does not retry forever', async () => {
    const h = setup();
    const bad = { ...(ev({}) as object), body: '{not json' };
    expect(await h.handler(bad as never)).toMatchObject({ statusCode: 200 });
  });

  it('never logs the message text or chat id', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    const h = setup({ extract: async () => { throw new Error('boom'); } });
    await link(h);
    await h.handler(ev(textUpdate('secret 30 कंबल Rukhsana')));
    const logged = spies.flatMap((s) => s.mock.calls.map((c) => JSON.stringify(c))).join('\n');
    spies.forEach((s) => s.mockRestore());
    expect(logged).not.toContain('Rukhsana');
    expect(logged).not.toContain('"42"');
    expect(h.sent.at(-1)!.text).toMatch(/फिर से|दोबारा/);
  });

  it('stores a hashed chat key, not the raw chat id', async () => {
    const h = setup();
    await link(h);
    const key = await keyFor(h, 42);
    expect(key).not.toContain('42');
    expect(key).toMatch(/^[0-9a-f]{32,}$/);
  });
});

async function keyFor(_h: unknown, chatId: number) {
  const { chatKey } = await import('../src/telegram.js');
  return chatKey(chatId);
}
