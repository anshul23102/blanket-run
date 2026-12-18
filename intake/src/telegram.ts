// Telegram webhook (Lambda function URL). Flow:
//   secret header check (401 on mismatch) → dedupe on update_id →
//   /start <shelterToken> links the chat to a shelter →
//   text or voice (→ transcribe) → extractNeed → confirm card ✅ हाँ / ✏️ बदलें (+ Polly voice note) →
//   ✅ saves the need exactly once (idempotency key = update_id of the message that produced it).
// Privacy: the chat id is only used in memory to reply; storage keys are a SHA-256 of it, and nothing
// from the message (text, numbers, chat id, names) is logged.
import { createHash, timingSafeEqual } from 'node:crypto';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { Logger } from '@aws-lambda-powertools/logger';
import type { Counts, Need, Shelter } from '@br/core';
import type { ExtractResult } from './extract.js';
import { confirmCard, detectLang, followUpFor, savedText, spokenCard, t, type Lang } from './i18n.js';

export interface SaveNeedInput {
  shelterId: string;
  requested: Counts;
  flags: Need['flags'];
  peopleTonight: number;
  source: 'telegram' | 'voice';
  idempotencyKey: string;
}

export interface Button { text: string; data: string }
export interface TelegramApi {
  sendMessage(chatId: number, text: string, opts?: { buttons?: Button[][] }): Promise<void>;
  sendVoice(chatId: number, audio: Uint8Array): Promise<void>;
  answerCallback(callbackId: string, text?: string): Promise<void>;
  getFileBytes(fileId: string): Promise<Uint8Array>;
}

export type Session =
  | { kind: 'confirm'; pendingId: string; counts: Counts; flags: Need['flags']; peopleTonight: number | null; source: 'telegram' | 'voice'; lang: Lang; at: number }
  | { kind: 'followup'; text: string; source: 'telegram' | 'voice'; lang: Lang; at: number };

export interface ChatStore {
  getShelter(chatKey: string): Promise<string | null>;
  setShelter(chatKey: string, shelterId: string): Promise<void>;
  getSession(chatKey: string): Promise<Session | null>;
  setSession(chatKey: string, s: Session | null): Promise<void>;
  /** Atomically mark an update as seen; true if it had been seen before. */
  seenUpdate(updateId: number): Promise<boolean>;
}

export interface TelegramDeps {
  getSecret(): Promise<string>;
  telegram: TelegramApi;
  store: ChatStore;
  resolveShelterToken(token: string): Promise<string | null>;
  saveNeed(input: SaveNeedInput): Promise<{ id: string }>;
  extract(text: string, opts: { lang: Lang }): Promise<ExtractResult>;
  transcribe(ogg: Uint8Array, opts: { id: string }): Promise<string>;
  speak?(textHi: string): Promise<Uint8Array>;
  now?(): Date;
}

const SESSION_TTL_MS = 30 * 60 * 1000;
const MAX_TEXT = 500;

export function chatKey(chatId: number | string): string {
  return createHash('sha256').update(`${process.env.CHAT_KEY_PEPPER ?? 'blanket-run'}:${chatId}`).digest('hex');
}

export function memoryStore(): ChatStore {
  const shelters = new Map<string, string>();
  const sessions = new Map<string, Session>();
  const seen = new Set<number>();
  return {
    getShelter: async (k) => shelters.get(k) ?? null,
    setShelter: async (k, s) => { shelters.set(k, s); },
    getSession: async (k) => sessions.get(k) ?? null,
    setSession: async (k, s) => { if (s) sessions.set(k, s); else sessions.delete(k); },
    seenUpdate: async (id) => { const had = seen.has(id); seen.add(id); return had; },
  };
}

function secretMatches(given: string | undefined, expected: string): boolean {
  if (!given || !expected) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const logger = new Logger({ serviceName: 'blanket-run-telegram' });

/** Log without personal data: event names and error class only (never text, chat ids or names). */
function logSafe(event: string, err?: unknown) {
  logger.warn(event, { errorName: err instanceof Error ? err.name : undefined });
}

interface TgMessage { message_id: number; chat: { id: number }; text?: string; voice?: { file_id: string }; from?: { language_code?: string } }
interface TgUpdate { update_id: number; message?: TgMessage; callback_query?: { id: string; data?: string; message?: { chat: { id: number } } } }

const ok = (): APIGatewayProxyResultV2 => ({ statusCode: 200, body: 'ok' });

export function createTelegramHandler(deps: TelegramDeps) {
  return async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
    const headers = Object.fromEntries(Object.entries(event.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]));
    let expected = '';
    try { expected = await deps.getSecret(); } catch (e) { logSafe('secret_unavailable', e); }
    if (!secretMatches(headers['x-telegram-bot-api-secret-token'], expected)) return { statusCode: 401, body: 'unauthorized' };

    let update: TgUpdate;
    try {
      const raw = event.isBase64Encoded ? Buffer.from(event.body ?? '', 'base64').toString('utf8') : event.body ?? '';
      update = JSON.parse(raw) as TgUpdate;
    } catch {
      return ok(); // a 2xx stops Telegram from retrying a body that will never parse
    }
    if (typeof update?.update_id !== 'number') return ok();
    if (await deps.store.seenUpdate(update.update_id)) return ok();

    try {
      if (update.callback_query) await onCallback(deps, update);
      else if (update.message) await onMessage(deps, update.update_id, update.message);
    } catch (e) {
      logSafe('update_failed', e);
    }
    return ok();
  };
}

async function reply(deps: TelegramDeps, chatId: number, text: string, buttons?: Button[][]) {
  await deps.telegram.sendMessage(chatId, text, buttons ? { buttons } : undefined);
}

async function onMessage(deps: TelegramDeps, updateId: number, msg: TgMessage) {
  const chatId = msg.chat.id;
  const key = chatKey(chatId);
  const text = (msg.text ?? '').trim();

  if (text.startsWith('/start')) {
    const token = text.split(/\s+/)[1] ?? '';
    const shelterId = token ? await deps.resolveShelterToken(token) : null;
    if (!shelterId) return reply(deps, chatId, t.hi.bad_token);
    await deps.store.setShelter(key, shelterId);
    await deps.store.setSession(key, null);
    return reply(deps, chatId, `${t.hi.linked}\n${t.hi.emergency}\n${t.hi.helpline}`);
  }
  if (text === '/help') return reply(deps, chatId, `${t.hi.help}\n${t.hi.emergency}\n${t.hi.helpline}`);

  const shelterId = await deps.store.getShelter(key);
  if (!shelterId) return reply(deps, chatId, t.hi.not_linked);

  let body = text;
  let source: 'telegram' | 'voice' = 'telegram';
  if (msg.voice) {
    source = 'voice';
    await reply(deps, chatId, t.hi.heard);
    try {
      const bytes = await deps.telegram.getFileBytes(msg.voice.file_id);
      body = (await deps.transcribe(bytes, { id: String(updateId) })).trim();
    } catch (e) {
      logSafe('transcribe_failed', e);
      body = '';
    }
    if (!body) return reply(deps, chatId, t.hi.voice_empty);
  }
  if (!body) return reply(deps, chatId, t.hi.help);
  body = body.slice(0, MAX_TEXT);

  const now = (deps.now?.() ?? new Date()).getTime();
  const prior = await deps.store.getSession(key);
  const lang: Lang = source === 'voice' ? 'hi' : detectLang(body);
  const full = prior?.kind === 'followup' && now - prior.at < SESSION_TTL_MS ? `${prior.text}\n${body}`.slice(0, MAX_TEXT * 2) : body;

  let r: ExtractResult;
  try {
    r = await deps.extract(full, { lang });
  } catch (e) {
    logSafe('extract_failed', e);
    return reply(deps, chatId, t[lang].error);
  }

  if (!r.ok) {
    await deps.store.setSession(key, { kind: 'followup', text: full, source: prior?.kind === 'followup' && prior.source === 'voice' ? 'voice' : source, lang, at: now });
    return reply(deps, chatId, `${r.item ? followUpFor(r.item, lang) : r.followUp}\n${t[lang].ask_hint}`);
  }

  const pendingId = String(updateId);
  const finalSource = prior?.kind === 'followup' && prior.source === 'voice' ? 'voice' : source;
  await deps.store.setSession(key, { kind: 'confirm', pendingId, counts: r.counts, flags: r.flags, peopleTonight: r.peopleTonight, source: finalSource, lang, at: now });
  await reply(deps, chatId, confirmCard(r, lang), [[{ text: t[lang].btn_yes, data: `ok:${pendingId}` }, { text: t[lang].btn_edit, data: `edit:${pendingId}` }]]);

  if (deps.speak && lang === 'hi') {
    try {
      await deps.telegram.sendVoice(chatId, await deps.speak(spokenCard(r, 'hi')));
    } catch (e) {
      logSafe('speak_failed', e);
    }
  }
}

async function onCallback(deps: TelegramDeps, update: TgUpdate) {
  const cb = update.callback_query!;
  const chatId = cb.message?.chat.id;
  await deps.telegram.answerCallback(cb.id);
  if (chatId === undefined) return;
  const key = chatKey(chatId);
  const [action, pendingId] = (cb.data ?? '').split(':');
  const session = await deps.store.getSession(key);
  const lang: Lang = session?.lang ?? 'hi';

  if (!session || session.kind !== 'confirm' || session.pendingId !== pendingId) {
    if (action === 'ok') await reply(deps, chatId, t[lang].already_saved);
    return;
  }
  if (action === 'edit') {
    await deps.store.setSession(key, null);
    return reply(deps, chatId, t[lang].edit);
  }
  if (action !== 'ok') return;

  const shelterId = await deps.store.getShelter(key);
  if (!shelterId) return reply(deps, chatId, t[lang].not_linked);
  await deps.saveNeed({
    shelterId,
    requested: session.counts,
    flags: session.flags,
    peopleTonight: session.peopleTonight ?? 0,
    source: session.source,
    idempotencyKey: `tg-${session.pendingId}`,
  });
  await deps.store.setSession(key, null);
  await reply(deps, chatId, savedText(lang));
}

// ---- real wiring (used by the Lambda; not exercised by unit tests) ----

export function createTelegramApi(token: string, fetchFn: typeof fetch = fetch): TelegramApi {
  const base = `https://api.telegram.org/bot${token}`;
  const call = async (method: string, body: unknown) => {
    const r = await fetchFn(`${base}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`telegram_${method}_${r.status}`);
    return (await r.json()) as { result?: { file_path?: string } };
  };
  return {
    sendMessage: async (chatId, text, opts) => {
      await call('sendMessage', {
        chat_id: chatId, text,
        ...(opts?.buttons ? { reply_markup: { inline_keyboard: opts.buttons.map((row) => row.map((b) => ({ text: b.text, callback_data: b.data }))) } } : {}),
      });
    },
    sendVoice: async (chatId, audio) => {
      const form = new FormData();
      form.set('chat_id', String(chatId));
      form.set('voice', new Blob([audio as BlobPart], { type: 'audio/ogg' }), 'reply.ogg');
      const r = await fetchFn(`${base}/sendVoice`, { method: 'POST', body: form });
      if (!r.ok) throw new Error(`telegram_sendVoice_${r.status}`);
    },
    answerCallback: async (id, text) => { await call('answerCallbackQuery', { callback_query_id: id, ...(text ? { text } : {}) }); },
    getFileBytes: async (fileId) => {
      const f = await call('getFile', { file_id: fileId });
      const path = f.result?.file_path;
      if (!path) throw new Error('telegram_getFile_no_path');
      const r = await fetchFn(`https://api.telegram.org/file/bot${token}/${path}`);
      if (!r.ok) throw new Error(`telegram_file_${r.status}`);
      return new Uint8Array(await r.arrayBuffer());
    },
  };
}

/** Reads a SecureString from SSM once per Lambda container. */
export function ssmParam(name: string): () => Promise<string> {
  let cached: Promise<string> | undefined;
  return () => {
    cached ??= (async () => {
      const { SSMClient, GetParameterCommand } = await import('@aws-sdk/client-ssm');
      const r = await new SSMClient({}).send(new GetParameterCommand({ Name: name, WithDecryption: true }));
      return r.Parameter?.Value ?? '';
    })();
    return cached;
  };
}

export type StorageWiring = Pick<TelegramDeps, 'saveNeed' | 'store' | 'resolveShelterToken'>;

/**
 * Storage wiring from the api package, on the BlanketRun table (TABLE_NAME):
 *  - saveNeed: repo.upsertNeed (source telegram/voice, idempotent on the update_id key);
 *  - store: DynamoDB ChatStore (hashed chat keys, TTLs);
 *  - resolveShelterToken: the token-card code (BR-XXXX) -> shelter id, as GET /tokens/{code}.
 */
export async function createStorageWiring(): Promise<StorageWiring> {
  const [{ makeDocClient, TABLE_NAME }, { createRepo }, { createTokenResolver }, { createNightStore }, { createGetNight }, { createDynamoChatStore }, { createSaveNeed }, shelters] =
    await Promise.all([
      import('../../api/src/table.js'),
      import('../../api/src/repo.js'),
      import('../../api/src/tokens.js'),
      import('../../api/src/cold-check.js'),
      import('../../api/src/night.js'),
      import('./chat-store.js'),
      import('./save-need.js'),
      import('../../data/shelters.json', { with: { type: 'json' } }).then((m) => m.default as Shelter[]),
    ]);
  const client = makeDocClient();
  const resolve = createTokenResolver(shelters);
  return {
    saveNeed: createSaveNeed({
      repo: createRepo(client, TABLE_NAME),
      shelters,
      getNight: createGetNight(createNightStore(client, TABLE_NAME)),
    }),
    store: createDynamoChatStore(client, TABLE_NAME),
    resolveShelterToken: async (token) => resolve(token),
  };
}

/**
 * Builds the production handler. The storage pieces (saveNeed, the chat store, token lookup) come from
 * the api package's repo, wired in by infra.
 */
export async function createDefaultHandler(wiring?: StorageWiring) {
  wiring ??= await createStorageWiring();
  const [{ extractNeed, bedrockConverse }, voice] = await Promise.all([import('./extract.js'), import('./voice.js')]);
  const token = await ssmParam(process.env.TELEGRAM_TOKEN_PARAM ?? '/blanket-run/telegram-token')();
  const converse = bedrockConverse();
  return createTelegramHandler({
    ...wiring,
    getSecret: ssmParam(process.env.TELEGRAM_SECRET_PARAM ?? '/blanket-run/telegram-secret'),
    telegram: createTelegramApi(token),
    extract: (text, opts) => extractNeed(text, { converse }, opts),
    transcribe: (ogg, opts) => voice.transcribe(ogg, opts),
    speak: (text) => voice.speak(text),
  });
}

let lambdaHandler: Promise<(event: APIGatewayProxyEventV2) => Promise<APIGatewayProxyResultV2>> | undefined;

/** Lambda entry (function URL). Built once per container. */
export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  lambdaHandler ??= createDefaultHandler().catch((e) => { lambdaHandler = undefined; throw e; });
  return (await lambdaHandler)(event);
}
