import { createHmac } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { memoryStore, type SaveNeedInput, type TelegramDeps } from '../src/telegram.js';
import { extractNeed } from '../src/extract.js';
import { createWhatsAppApi, createWhatsAppHandler, signatureValid, toUpdates, updateIdFor } from '../src/whatsapp.js';
import { echoConverse } from './helpers.js';

const APP_SECRET = 'app-secret-for-tests';
const VERIFY = 'verify-token-for-tests';

function setup() {
  const sent: Array<{ chatId: number; text: string; buttons?: { text: string; data: string }[][] }> = [];
  const saved: SaveNeedInput[] = [];
  const converse = echoConverse();
  const deps: TelegramDeps = {
    channel: 'whatsapp',
    getSecret: async () => '',
    telegram: {
      sendMessage: async (chatId, text, opts) => { sent.push({ chatId, text, buttons: opts?.buttons }); },
      sendVoice: async () => { throw new Error('no voice'); },
      answerCallback: async () => {},
      getFileBytes: async () => { throw new Error('no media'); },
    },
    store: memoryStore(),
    resolveShelterToken: async (t) => (t === 'NS107' ? 'S107' : null),
    saveNeed: async (input) => { saved.push(input); return { id: `N${saved.length}` }; },
    extract: (text, opts) => extractNeed(text, { converse }, opts),
    transcribe: async () => { throw new Error('no voice'); },
    now: () => new Date('2026-12-20T20:00:00Z'),
  };
  const handler = createWhatsAppHandler(deps, { verifyToken: async () => VERIFY, appSecret: async () => APP_SECRET });
  return { handler, sent, saved };
}

const sign = (body: string, secret = APP_SECRET) => 'sha256=' + createHmac('sha256', secret).update(body).digest('hex');
const payload = (messages: unknown[]) => ({ object: 'whatsapp_business_account', entry: [{ changes: [{ value: { messages } }] }] });
const post = (body: unknown, sig?: string) => {
  const raw = JSON.stringify(body);
  return { version: '2.0', rawPath: '/', rawQueryString: '', isBase64Encoded: false, headers: { 'x-hub-signature-256': sig ?? sign(raw) }, body: raw, requestContext: { http: { method: 'POST' } } } as never;
};
const get = (q: Record<string, string>) => ({ version: '2.0', rawPath: '/', rawQueryString: '', headers: {}, queryStringParameters: q, requestContext: { http: { method: 'GET' } } } as never);
const text = (id: string, body: string, from = '919999900001') => ({ from, id, type: 'text', text: { body } });

describe('WhatsApp webhook handshake and signature', () => {
  it('answers Meta\'s challenge only with the right verify token', async () => {
    const h = setup();
    expect(await h.handler(get({ 'hub.mode': 'subscribe', 'hub.verify_token': VERIFY, 'hub.challenge': '12345' }))).toMatchObject({ statusCode: 200, body: '12345' });
    expect(await h.handler(get({ 'hub.mode': 'subscribe', 'hub.verify_token': 'nope', 'hub.challenge': '12345' }))).toMatchObject({ statusCode: 403 });
  });
  it('is 503, not a crash, when the verify token or app secret are not set up yet', async () => {
    const deps = setup();
    const missing = createWhatsAppHandler({} as never, { verifyToken: async () => { throw new Error('ParameterNotFound'); }, appSecret: async () => { throw new Error('ParameterNotFound'); } });
    expect(await missing(get({ 'hub.mode': 'subscribe', 'hub.verify_token': 'x', 'hub.challenge': '1' }))).toMatchObject({ statusCode: 503 });
    expect(await missing(post(payload([text('w1', 'hi')])))).toMatchObject({ statusCode: 503 });
    expect(deps.sent).toEqual([]);
  });
  it('rejects a wrong or missing signature and does nothing else', async () => {
    const h = setup();
    expect(await h.handler(post(payload([text('w1', '30 कंबल चाहिए')]), 'sha256=' + '0'.repeat(64)))).toMatchObject({ statusCode: 401 });
    expect(await h.handler(post(payload([text('w2', '30 कंबल चाहिए')]), ''))).toMatchObject({ statusCode: 401 });
    expect(h.sent).toEqual([]);
  });
  it('signatureValid is constant-shape and strict', () => {
    const body = '{"a":1}';
    expect(signatureValid(body, sign(body), APP_SECRET)).toBe(true);
    expect(signatureValid(body, sign(body, 'other'), APP_SECRET)).toBe(false);
    expect(signatureValid(body, undefined, APP_SECRET)).toBe(false);
    expect(signatureValid(body, 'sha256=zz', APP_SECRET)).toBe(false);
  });
});

describe('WhatsApp messages run through the same bot logic', () => {
  it('an unlinked number gets the no-write demo reply: nothing is saved', async () => {
    const h = setup();
    expect(await h.handler(post(payload([text('w10', '30 kambal chahiye, 8 bachche hain')])))).toMatchObject({ statusCode: 200 });
    expect(h.sent.length).toBeGreaterThan(0);
    expect(h.saved).toEqual([]);
  });

  it('link with "start NS107", send a need, see the confirm card, tap Yes: saved once, source whatsapp, key wa-', async () => {
    const h = setup();
    await h.handler(post(payload([text('w20', 'start NS107')])));
    await h.handler(post(payload([text('w21', '30 कंबल चाहिए')])));
    const card = h.sent.at(-1)!;
    expect(card.buttons?.flat().length).toBe(2);
    const yes = card.buttons!.flat().find((b) => b.data.startsWith('ok:'))!;
    expect(h.saved).toEqual([]); // nothing is saved before Yes
    const tap = { from: '919999900001', id: 'w22', type: 'interactive', interactive: { type: 'button_reply', button_reply: { id: yes.data, title: 'Yes' } } };
    await h.handler(post(payload([tap])));
    await h.handler(post(payload([tap]))); // Meta redelivery: still once
    expect(h.saved).toHaveLength(1);
    expect(h.saved[0]).toMatchObject({ shelterId: 'S107', source: 'whatsapp' });
    expect(h.saved[0]!.idempotencyKey.startsWith('wa-')).toBe(true);
  });

  it('a redelivered message is handled once', async () => {
    const h = setup();
    await h.handler(post(payload([text('w30', 'start NS107')])));
    const before = h.sent.length;
    await h.handler(post(payload([text('w30', 'start NS107')])));
    expect(h.sent.length).toBe(before);
  });

  it('images, voice notes and other media get the "please type it" reply and save nothing', async () => {
    const h = setup();
    await h.handler(post(payload([text('w40', 'start NS107')])));
    const before = h.sent.length;
    await h.handler(post(payload([{ from: '919999900001', id: 'w41', type: 'image' }, { from: '919999900001', id: 'w42', type: 'audio' }])));
    expect(h.sent.length).toBe(before + 2);
    expect(h.saved).toEqual([]);
  });

  it('a malformed sender number is dropped, never passed on', () => {
    expect(toUpdates(payload([{ from: '../etc', id: 'x', type: 'text', text: { body: 'hi' } }, { from: '12', id: 'y', type: 'text', text: { body: 'hi' } }]) as never)).toEqual([]);
    expect(toUpdates(payload([text('z', 'hello', '919999900002')]) as never)[0]!.update_id).toBe(updateIdFor('z'));
    expect(Number.isSafeInteger(updateIdFor('wamid.HBgM'))).toBe(true);
  });
});

describe('Graph API replies', () => {
  const capture = () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const f = (async (url: string, init: RequestInit) => { calls.push({ url, init }); return { ok: true, status: 200 }; }) as unknown as typeof fetch;
    return { calls, f };
  };
  it('plain text and reply buttons (at most 3, titles at most 20 characters)', async () => {
    const { calls, f } = capture();
    const api = createWhatsAppApi('TOKEN', 'PHONE_ID', f);
    await api.sendMessage(919999900001, 'hello');
    await api.sendMessage(919999900001, 'confirm?', { buttons: [[{ text: 'a'.repeat(40), data: 'ok:1' }, { text: 'No', data: 'edit:1' }], [{ text: 'c', data: 'c' }, { text: 'd', data: 'd' }]] });
    expect(calls[0]!.url).toContain('/PHONE_ID/messages');
    expect((calls[0]!.init.headers as Record<string, string>).authorization).toBe('Bearer TOKEN');
    const plain = JSON.parse(calls[0]!.init.body as string);
    expect(plain).toMatchObject({ messaging_product: 'whatsapp', to: '919999900001', type: 'text', text: { body: 'hello' } });
    const btn = JSON.parse(calls[1]!.init.body as string);
    expect(btn.type).toBe('interactive');
    expect(btn.interactive.action.buttons).toHaveLength(3);
    expect(btn.interactive.action.buttons[0].reply.title).toHaveLength(20);
  });
  it('a failed send throws a plain code, without the token or the number', async () => {
    const api = createWhatsAppApi('TOKEN', 'PHONE_ID', (async () => ({ ok: false, status: 401 })) as unknown as typeof fetch);
    await expect(api.sendMessage(919999900001, 'x')).rejects.toThrow('whatsapp_send_401');
  });
});
