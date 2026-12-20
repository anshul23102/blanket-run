// WhatsApp (Meta WhatsApp Business Cloud API) webhook, as a thin adapter over the Telegram bot's logic.
//
// NOT CONNECTED YET. This file, its tests and docs/WHATSAPP-SETUP.md are ready; it needs four values from Meta
// that only the account owner can create (see the setup doc). Until the SSM parameters exist the function answers 503.
//
// What it does, in the same order as the Telegram bot:
//   GET  → Meta's webhook handshake (hub.verify_token must match WHATSAPP_VERIFY_TOKEN, answers hub.challenge)
//   POST → X-Hub-Signature-256 must match HMAC-SHA256(app secret, raw body) → each message becomes a Telegram-shaped
//          update → processUpdate() (dedupe, rate limits, extraction, confirm card, saveNeed) → replies through the Graph API.
// Same rules as Telegram: Bedrock only reads, code checks every number, nothing is saved until the caretaker taps Yes,
// no message text or phone number is logged, and the phone number is only used in memory to reply (storage keys are a
// peppered SHA-256; the WhatsApp function uses its own pepper so keys never collide with Telegram's).
// Text only for now: voice notes, images and other media get the "please type it" reply.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { createStorageWiring, processUpdate, setChatPepper, ssmParam, type Button, type StorageWiring, type TelegramApi, type TelegramDeps, type TgUpdate } from './telegram.js';

/** SSM parameter names (values are created by hand; this repo holds no secret). */
export const WHATSAPP_PARAMS = {
  verifyToken: '/blanket-run/whatsapp-verify-token',   // any long random string you choose; you type the same into Meta's webhook form
  appSecret: '/blanket-run/whatsapp-app-secret',       // Meta app dashboard → App settings → Basic → App secret
  accessToken: '/blanket-run/whatsapp-access-token',   // a permanent System User token with whatsapp_business_messaging
  phoneNumberId: '/blanket-run/whatsapp-phone-number-id', // WhatsApp → API setup → Phone number ID (not secret)
} as const;

const GRAPH_VERSION = 'v21.0'; // check Meta's current version when connecting
const TIMEOUT_MS = 10_000;

const waLog = (event: string, err?: unknown) => console.warn(JSON.stringify({ channel: 'whatsapp', event, errorName: err instanceof Error ? err.name : undefined }));

/** Number that is stable per WhatsApp message id and safe as a JS integer (48 bits). */
export function updateIdFor(wamid: string): number {
  return parseInt(createHash('sha256').update(wamid).digest('hex').slice(0, 12), 16);
}

interface WaMessage {
  from?: string; id?: string; type?: string;
  text?: { body?: string };
  interactive?: { type?: string; button_reply?: { id?: string; title?: string } };
}
interface WaPayload { object?: string; entry?: Array<{ changes?: Array<{ value?: { messages?: WaMessage[] } }> }> }

/** "start NS107" / "link NS107" is how a WhatsApp user links their chat (Telegram has the /start deep link). */
function normaliseText(body: string): string {
  const m = /^\s*(?:\/)?(?:start|link)\s+([A-Za-z0-9-]{3,32})\s*$/i.exec(body);
  return m ? `/start ${m[1]}` : body;
}

/** WhatsApp payload → Telegram-shaped updates (what processUpdate understands). Unknown or unsafe ids are dropped. */
export function toUpdates(payload: WaPayload): TgUpdate[] {
  const out: TgUpdate[] = [];
  for (const entry of payload?.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const m of change.value?.messages ?? []) {
        if (!m?.id || !m.from || !/^\d{6,15}$/.test(m.from)) continue;
        const chatId = Number(m.from);
        const update_id = updateIdFor(m.id);
        if (m.type === 'text' && typeof m.text?.body === 'string') {
          out.push({ update_id, message: { message_id: update_id, chat: { id: chatId }, text: normaliseText(m.text.body) } });
        } else if (m.type === 'interactive' && m.interactive?.type === 'button_reply' && typeof m.interactive.button_reply?.id === 'string') {
          out.push({ update_id, callback_query: { id: m.id, data: m.interactive.button_reply.id, message: { chat: { id: chatId } } } });
        } else {
          // image, video, audio (voice note), document, sticker, location, contacts: not supported yet
          out.push({ update_id, message: { message_id: update_id, chat: { id: chatId }, document: {} } });
        }
      }
    }
  }
  return out;
}

export function signatureValid(rawBody: string, header: string | undefined, appSecret: string): boolean {
  if (!header || !appSecret) return false;
  const given = Buffer.from(header.replace(/^sha256=/, ''), 'hex');
  const expected = createHmac('sha256', appSecret).update(rawBody).digest();
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Replies through the Graph API. Buttons become WhatsApp reply buttons (3 at most, 20 characters each). */
export function createWhatsAppApi(accessToken: string, phoneNumberId: string, fetchFn: typeof fetch = fetch): TelegramApi {
  const url = `https://graph.facebook.com/${process.env.WHATSAPP_GRAPH_VERSION ?? GRAPH_VERSION}/${phoneNumberId}/messages`;
  const post = async (body: unknown) => {
    const r = await fetchFn(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', ...(body as object) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!r.ok) throw new Error(`whatsapp_send_${r.status}`);
  };
  return {
    async sendMessage(chatId: number, text: string, opts?: { buttons?: Button[][] }) {
      const buttons = (opts?.buttons ?? []).flat().slice(0, 3);
      if (buttons.length) {
        return post({ to: String(chatId), type: 'interactive', interactive: { type: 'button', body: { text: text.slice(0, 1024) }, action: { buttons: buttons.map((b) => ({ type: 'reply', reply: { id: b.data.slice(0, 256), title: b.text.slice(0, 20) } })) } } });
      }
      return post({ to: String(chatId), type: 'text', text: { body: text.slice(0, 4096), preview_url: false } });
    },
    async sendVoice() { throw new Error('whatsapp_voice_not_supported'); },
    async answerCallback() { /* WhatsApp has no callback acknowledgement */ },
    async getFileBytes() { throw new Error('whatsapp_media_not_supported'); },
  };
}

export interface WhatsAppConfig {
  verifyToken(): Promise<string>;
  appSecret(): Promise<string>;
}

const ok = (): APIGatewayProxyResultV2 => ({ statusCode: 200, body: 'ok' });

export function createWhatsAppHandler(deps: TelegramDeps, cfg: WhatsAppConfig) {
  return async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
    const method = event.requestContext?.http?.method ?? 'POST';
    if (method === 'GET') {
      const q = event.queryStringParameters ?? {};
      let expected = '';
      try { expected = await cfg.verifyToken(); } catch (e) { waLog('verify_token_unavailable', e); return { statusCode: 503, body: 'not_configured' }; }
      if (q['hub.mode'] === 'subscribe' && expected && q['hub.verify_token'] === expected && typeof q['hub.challenge'] === 'string') {
        return { statusCode: 200, headers: { 'content-type': 'text/plain' }, body: q['hub.challenge'] };
      }
      return { statusCode: 403, body: 'forbidden' };
    }
    const raw = event.isBase64Encoded ? Buffer.from(event.body ?? '', 'base64').toString('utf8') : event.body ?? '';
    const headers = Object.fromEntries(Object.entries(event.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]));
    let secret = '';
    try { secret = await cfg.appSecret(); } catch (e) { waLog('app_secret_unavailable', e); return { statusCode: 503, body: 'not_configured' }; }
    if (!signatureValid(raw, headers['x-hub-signature-256'], secret)) return { statusCode: 401, body: 'unauthorized' };
    let payload: WaPayload;
    try { payload = JSON.parse(raw) as WaPayload; } catch { return ok(); }
    if (payload?.object !== 'whatsapp_business_account') return ok();
    for (const u of toUpdates(payload)) await processUpdate(deps, u); // never throws; a 2xx stops Meta's retries
    return ok();
  };
}

// ---- Lambda wiring (not exercised by unit tests) ----

async function buildDeps(wiring?: StorageWiring): Promise<{ deps: TelegramDeps; cfg: WhatsAppConfig }> {
  wiring ??= await createStorageWiring();
  const [{ extractNeed, bedrockConverse }] = await Promise.all([import('./extract.js')]);
  // Own pepper: WhatsApp keys must never equal Telegram keys, even for the same digits.
  if (process.env.CHAT_KEY_PEPPER_PARAM && !process.env.CHAT_KEY_PEPPER) setChatPepper(`${await ssmParam(process.env.CHAT_KEY_PEPPER_PARAM)()}:wa`);
  const [token, phoneId] = await Promise.all([
    ssmParam(process.env.WHATSAPP_ACCESS_TOKEN_PARAM ?? WHATSAPP_PARAMS.accessToken)(),
    ssmParam(process.env.WHATSAPP_PHONE_NUMBER_ID_PARAM ?? WHATSAPP_PARAMS.phoneNumberId)(),
  ]);
  const converse = bedrockConverse();
  return {
    deps: {
      ...wiring,
      channel: 'whatsapp',
      getSecret: async () => '',
      telegram: createWhatsAppApi(token, phoneId),
      extract: (text, opts) => extractNeed(text, { converse }, opts),
      transcribe: async () => { throw new Error('whatsapp_voice_not_supported'); },
    },
    cfg: {
      verifyToken: ssmParam(process.env.WHATSAPP_VERIFY_TOKEN_PARAM ?? WHATSAPP_PARAMS.verifyToken),
      appSecret: ssmParam(process.env.WHATSAPP_APP_SECRET_PARAM ?? WHATSAPP_PARAMS.appSecret),
    },
  };
}

let built: Promise<ReturnType<typeof createWhatsAppHandler>> | undefined;

/** Lambda entry (function URL). Missing SSM parameters → 503, never a crash loop. */
export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  try {
    built ??= buildDeps().then(({ deps, cfg }) => createWhatsAppHandler(deps, cfg)).catch((e) => { built = undefined; throw e; });
    return await (await built)(event);
  } catch (e) {
    waLog('not_configured', e);
    return { statusCode: 503, body: 'not_configured' };
  }
}
