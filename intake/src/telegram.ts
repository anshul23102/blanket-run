// Telegram webhook (Lambda function URL). Flow:
//   secret header check (401 on mismatch) → dedupe on update_id →
//   /start <shelterToken> links the chat to a shelter →
//   text or voice (→ transcribe) → extractNeed → confirm card ✅ हाँ / ✏️ बदलें (+ Polly voice note) →
//   ✅ saves the need exactly once (idempotency key = update_id of the message that produced it).
// Privacy: the chat id is only used in memory to reply; storage keys are a SHA-256 of it, and nothing
// from the message (text, numbers, chat id, names) is logged.
import { createHash, timingSafeEqual } from 'node:crypto';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2, SQSBatchResponse, SQSEvent } from 'aws-lambda';
import { Logger } from '@aws-lambda-powertools/logger';
import type { Counts, ItemType, Need, Shelter } from '@br/core';
import type { ExtractResult } from './extract.js';
import { confirmCard, demoCard, detectLang, followUpFor, itemLabel, savedText, spokenCard, t, type Lang } from './i18n.js';

/** Where a need came from. 'voice' is a Telegram voice note; WhatsApp is typed text only for now. */
export type Source = 'telegram' | 'voice' | 'whatsapp';

export interface SaveNeedInput {
  shelterId: string;
  requested: Counts;
  flags: Need['flags'];
  peopleTonight: number;
  source: Source;
  idempotencyKey: string;
}

export interface Button { text: string; data: string }
export interface TelegramApi {
  sendMessage(chatId: number, text: string, opts?: { buttons?: Button[][] }): Promise<void>;
  sendVoice(chatId: number, audio: Uint8Array): Promise<void>;
  answerCallback(callbackId: string, text?: string): Promise<void>;
  getFileBytes(fileId: string): Promise<Uint8Array>;
}

const toLatinDigits = (d: string): string => d.replace(/[\u0966-\u096F]/g, (c) => String(c.charCodeAt(0) - 0x0966));

export type Session =
  | { kind: 'confirm'; pendingId: string; counts: Counts; flags: Need['flags']; peopleTonight: number | null; source: Source; lang: Lang; at: number }
  | { kind: 'followup'; text: string; item?: ItemType; source: Source; lang: Lang; at: number };

export interface ChatStore {
  getShelter(chatKey: string): Promise<string | null>;
  setShelter(chatKey: string, shelterId: string): Promise<void>;
  getSession(chatKey: string): Promise<Session | null>;
  setSession(chatKey: string, s: Session | null): Promise<void>;
  /** Atomically mark an update as seen; true if it had been seen before. */
  seenUpdate(updateId: number): Promise<boolean>;
  /** Small per-chat counters (rate limits, bad /start tries). `name` already carries its time bucket. */
  getCount(chatKey: string, name: string): Promise<number>;
  /** Atomic +1; returns the new value. The counter may be forgotten after `ttlSeconds`. */
  addCount(chatKey: string, name: string, ttlSeconds: number): Promise<number>;
}

export interface TelegramDeps {
  /** Which messenger these deps serve. Default 'telegram'. The WhatsApp adapter (whatsapp.ts) reuses all of this logic with 'whatsapp'. */
  channel?: 'telegram' | 'whatsapp';
  getSecret(): Promise<string>;
  telegram: TelegramApi;
  store: ChatStore;
  resolveShelterToken(token: string): Promise<string | null>;
  saveNeed(input: SaveNeedInput): Promise<{ id: string }>;
  extract(text: string, opts: { lang: Lang }): Promise<ExtractResult>;
  transcribe(ogg: Uint8Array, opts: { id: string }): Promise<string>;
  speak?(textHi: string): Promise<Uint8Array>;
  /**
   * Queue for slow work (voice notes). With it, the webhook answers 200 straight away and the
   * queue worker (createTelegramWorker) does the download, transcription and reply.
   */
  enqueue?(body: string): Promise<void>;
  now?(): Date;
}

const SESSION_TTL_MS = 30 * 60 * 1000;
const MAX_TEXT = 500;

/** Per chat, per hour. */
export const LIMITS = {
  messages: 20, voiceNotes: 5, badStarts: 5, maxVoiceSeconds: 60,
  /** Unlinked chats get a no-write demo that costs a model call: a few per chat per hour, and a cap across all chats. */
  demoPerChat: 6, demoAllChats: 150,
  /** A 60 s Telegram voice note is about 250 KB; anything past this is not a voice note. */
  maxVoiceBytes: 2_000_000,
} as const;
const ALL_CHATS = 'all-chats';
const HOUR_MS = 3_600_000;
const HOUR_S = 3600;

let pepper: string | undefined;
/** The secret pepper for hashed chat ids (from SSM in Lambda). Unset = the public dev default. */
export function setChatPepper(value: string | undefined) { pepper = value; }

export function chatKey(chatId: number | string): string {
  return createHash('sha256').update(`${process.env.CHAT_KEY_PEPPER ?? pepper ?? 'blanket-run'}:${chatId}`).digest('hex');
}

export function memoryStore(): ChatStore {
  const shelters = new Map<string, string>();
  const sessions = new Map<string, Session>();
  const seen = new Set<number>();
  const counts = new Map<string, number>();
  return {
    getCount: async (k, name) => counts.get(`${k}:${name}`) ?? 0,
    addCount: async (k, name) => { const n = (counts.get(`${k}:${name}`) ?? 0) + 1; counts.set(`${k}:${name}`, n); return n; },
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

export interface TgMessage { message_id: number; chat: { id: number }; text?: string; voice?: { file_id: string; duration?: number }; photo?: unknown; document?: unknown; video?: unknown; video_note?: unknown; audio?: unknown; sticker?: unknown; animation?: unknown; location?: unknown; contact?: unknown; from?: { language_code?: string } }
export interface TgUpdate { update_id: number; message?: TgMessage; callback_query?: { id: string; data?: string; message?: { chat: { id: number } } } }

const ok = (): APIGatewayProxyResultV2 => ({ statusCode: 200, body: 'ok' });

/** Dedupe, then route one update (message or button tap). Shared by the Telegram webhook and the WhatsApp adapter. Never throws. */
export async function processUpdate(deps: TelegramDeps, update: TgUpdate): Promise<void> {
  if (typeof update?.update_id !== 'number') return;
  if (await deps.store.seenUpdate(update.update_id)) return;
  try {
    if (update.callback_query) await onCallback(deps, update);
    else if (update.message) await onMessage(deps, update.update_id, update.message, false);
  } catch (e) {
    logSafe('update_failed', e);
  }
}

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
    await processUpdate(deps, update);
    return ok();
  };
}

/**
 * SQS worker for the voice notes the webhook queued: the slow part (download, Transcribe, model,
 * Polly). Limits were already applied at the webhook. A body that cannot be parsed is dropped, since
 * retrying it can never help; a thrown error is reported so SQS retries and finally dead-letters it.
 */
export function createTelegramWorker(deps: TelegramDeps) {
  return async (event: SQSEvent): Promise<SQSBatchResponse> => {
    const batchItemFailures: SQSBatchResponse['batchItemFailures'] = [];
    for (const rec of event.Records ?? []) {
      let update: TgUpdate;
      try {
        update = JSON.parse(rec.body) as TgUpdate;
      } catch {
        continue;
      }
      if (typeof update?.update_id !== 'number' || !update.message) continue;
      try {
        await onMessage(deps, update.update_id, update.message, true);
      } catch (e) {
        logSafe('worker_failed', e);
        batchItemFailures.push({ itemIdentifier: rec.messageId });
      }
    }
    return { batchItemFailures };
  };
}

async function reply(deps: TelegramDeps, chatId: number, text: string, buttons?: Button[][]) {
  await deps.telegram.sendMessage(chatId, text, buttons ? { buttons } : undefined);
}

/** Per-chat hourly limit. Returns true when the message may go on; replies once when it first trips. */
async function admit(deps: TelegramDeps, chatId: number, key: string, name: string, limit: number, hour: number): Promise<boolean> {
  const n = await deps.store.addCount(key, `${name}:${hour}`, 2 * HOUR_S);
  if (n <= limit) return true;
  if (n === limit + 1) await reply(deps, chatId, t.hi.rate_limited);
  return false;
}

async function onMessage(deps: TelegramDeps, updateId: number, msg: TgMessage, fromQueue: boolean) {
  const chatId = msg.chat.id;
  const key = chatKey(chatId);
  const text = (msg.text ?? '').trim();
  const nowMs = (deps.now?.() ?? new Date()).getTime();
  const hour = Math.floor(nowMs / HOUR_MS);

  if (!fromQueue) {
    if (!(await admit(deps, chatId, key, 'msg', LIMITS.messages, hour))) return;
    if (msg.voice && (msg.voice.duration ?? 0) > LIMITS.maxVoiceSeconds) return reply(deps, chatId, t.hi.voice_too_long);
  }

  if (text.startsWith('/start')) {
    // Guessing codes: after 5 bad tries in an hour this chat is refused, even with a good code.
    const bucket = `startfail:${hour}`;
    if ((await deps.store.getCount(key, bucket)) >= LIMITS.badStarts) return reply(deps, chatId, t.hi.too_many_tries);
    const token = text.split(/\s+/)[1] ?? '';
    // A bare /start (the chat opened without the QR code): explain the steps, not an error. Linked chats get the help text.
    if (!token) {
      if (await deps.store.getShelter(key)) return reply(deps, chatId, `${t.hi.steps}\n${t.hi.emergency}\n${t.hi.helpline}`);
      return reply(deps, chatId, `${t.hi.start_no_code}\n${t.hi.emergency}\n${t.hi.helpline}`);
    }
    const shelterId = token ? await deps.resolveShelterToken(token) : null;
    if (!shelterId) {
      await deps.store.addCount(key, bucket, 2 * HOUR_S);
      return reply(deps, chatId, t.hi.bad_token);
    }
    await deps.store.setShelter(key, shelterId);
    await deps.store.setSession(key, null);
    return reply(deps, chatId, `${t.hi.linked}\n${t.hi.steps}\n${t.hi.emergency}\n${t.hi.helpline}`);
  }
  if (/^\/help(@\w+)?$/i.test(text)) return reply(deps, chatId, `${t.hi.help}\n${t.hi.steps}\n${t.hi.emergency}\n${t.hi.helpline}`);

  const shelterId = await deps.store.getShelter(key);
  const unsupported = !msg.voice && !text && !!(msg.photo || msg.document || msg.video || msg.video_note || msg.audio || msg.sticker || msg.animation || msg.location || msg.contact);
  if (!shelterId) {
    if (unsupported) return reply(deps, chatId, t.hi.unsupported_unlinked);
    if (!text || msg.voice) return reply(deps, chatId, t.hi.not_linked);
    return demoReply(deps, chatId, text.slice(0, MAX_TEXT));
  }
  if (unsupported) return reply(deps, chatId, t.hi.unsupported);

  let body = text;
  let source: Source = deps.channel ?? 'telegram';
  if (msg.voice) {
    source = 'voice';
    if (!fromQueue) {
      if (!(await admit(deps, chatId, key, 'voice', LIMITS.voiceNotes, hour))) return;
      await reply(deps, chatId, t.hi.heard);
      if (deps.enqueue) {
        // Answer Telegram now; the queue worker does the slow part.
        try {
          // Only what the worker needs (no names or other profile fields) goes on the queue.
          await deps.enqueue(JSON.stringify({
            update_id: updateId,
            message: { message_id: msg.message_id, chat: { id: chatId }, voice: msg.voice, ...(msg.from?.language_code ? { from: { language_code: msg.from.language_code } } : {}) },
          }));
          return;
        } catch (e) {
          logSafe('enqueue_failed', e); // fall through and do it here
        }
      }
    }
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
  const fresh = prior?.kind === 'followup' && now - prior.at < SESSION_TTL_MS ? prior : null;
  // The bot just asked "how many <item>?" and the reply is only a number: that number answers the question. It is written by the user, so every count is still traceable to their own text.
  const bare = fresh?.item ? /^\s*([0-9\u0966-\u096F]{1,4})\s*(?:थाली|plates?|cups?|कप|पैकेट|packets?|जोड़ी|pairs?)?\s*$/i.exec(body) : null;
  const answer = bare && fresh?.item ? `${toLatinDigits(bare[1])} ${itemLabel(fresh.item, fresh.lang)}` : body;
  const full = fresh ? `${fresh.text}\n${answer}`.slice(0, MAX_TEXT * 2) : body;

  let r: ExtractResult;
  try {
    r = await deps.extract(full, { lang });
  } catch (e) {
    logSafe('extract_failed', e);
    return reply(deps, chatId, t[lang].error);
  }

  if (!r.ok) {
    await deps.store.setSession(key, { kind: 'followup', text: full, item: r.item, source: prior?.kind === 'followup' && prior.source === 'voice' ? 'voice' : source, lang, at: now });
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

/**
 * Demo for a chat that is not linked (a judge trying the bot without a token card): the same extraction
 * and number checks as a real need, a reply of what was understood, and NO write of any kind
 * (no need, no session, no link). Only the usual per-chat hourly counter has been touched.
 */
async function demoReply(deps: TelegramDeps, chatId: number, body: string) {
  const lang: Lang = detectLang(body);
  // Cost cap on the open surface: anyone can message the bot, so the unlinked demo has its own per-chat and global hourly budgets.
  const hour = Math.floor((deps.now?.() ?? new Date()).getTime() / HOUR_MS);
  if (!(await admit(deps, chatId, chatKey(chatId), 'demo', LIMITS.demoPerChat, hour))) return;
  if ((await deps.store.addCount(ALL_CHATS, `demo:${hour}`, 2 * HOUR_S)) > LIMITS.demoAllChats) return reply(deps, chatId, t.hi.rate_limited);
  let r: ExtractResult;
  try {
    r = await deps.extract(body, { lang });
  } catch (e) {
    logSafe('demo_extract_failed', e);
    return reply(deps, chatId, `${t[lang].error}\n${t.hi.not_linked}`);
  }
  if (!r.ok) {
    const q = r.item ? followUpFor(r.item, lang) : r.followUp;
    return reply(deps, chatId, `${t.hi.demo_title.split(':')[0]}\n${q}\n${t[lang].ask_hint}\n${t.hi.demo_ask_note}\n${t.en.demo_ask_note}`);
  }
  return reply(deps, chatId, demoCard(r, lang));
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
    idempotencyKey: `${deps.channel === 'whatsapp' ? 'wa' : 'tg'}-${session.pendingId}`,
  });
  await deps.store.setSession(key, null);
  await reply(deps, chatId, savedText(lang));
}

// ---- real wiring (used by the Lambda; not exercised by unit tests) ----

/** A hung Telegram call must not hold the Lambda for its whole timeout. */
const TG_TIMEOUT_MS = 10_000;

export function createTelegramApi(token: string, fetchFn: typeof fetch = fetch): TelegramApi {
  const base = `https://api.telegram.org/bot${token}`;
  const call = async (method: string, body: unknown) => {
    const r = await fetchFn(`${base}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(TG_TIMEOUT_MS) });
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
      const r = await fetchFn(`${base}/sendVoice`, { method: 'POST', body: form, signal: AbortSignal.timeout(TG_TIMEOUT_MS * 2) });
      if (!r.ok) throw new Error(`telegram_sendVoice_${r.status}`);
    },
    answerCallback: async (id, text) => { await call('answerCallbackQuery', { callback_query_id: id, ...(text ? { text } : {}) }); },
    getFileBytes: async (fileId) => {
      const f = await call('getFile', { file_id: fileId });
      const path = f.result?.file_path;
      if (!path) throw new Error('telegram_getFile_no_path');
      const r = await fetchFn(`https://api.telegram.org/file/bot${token}/${path}`, { signal: AbortSignal.timeout(TG_TIMEOUT_MS * 2) });
      if (!r.ok) throw new Error(`telegram_file_${r.status}`);
      const len = Number(r.headers.get('content-length'));
      if (Number.isFinite(len) && len > LIMITS.maxVoiceBytes) throw new Error('telegram_file_too_large');
      const bytes = new Uint8Array(await r.arrayBuffer());
      if (bytes.byteLength > LIMITS.maxVoiceBytes) throw new Error('telegram_file_too_large');
      return bytes;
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
    cached.catch(() => { cached = undefined; }); // a failed read is retried on the next call, not cached
    return cached;
  };
}

export type StorageWiring = Pick<TelegramDeps, 'saveNeed' | 'store' | 'resolveShelterToken'>;

/** Sends a message to the voice queue (VOICE_QUEUE_URL). Undefined when no queue is configured. */
export function sqsEnqueue(queueUrl = process.env.VOICE_QUEUE_URL): TelegramDeps['enqueue'] {
  if (!queueUrl) return undefined;
  let client: Promise<{ send(cmd: unknown): Promise<unknown>; SendMessageCommand: new (i: { QueueUrl: string; MessageBody: string }) => unknown }> | undefined;
  return async (body) => {
    client ??= import('@aws-sdk/client-sqs').then((m) => {
      const c = new m.SQSClient({});
      return { send: (cmd: unknown) => c.send(cmd as never), SendMessageCommand: m.SendMessageCommand as never };
    });
    const c = await client;
    await c.send(new c.SendMessageCommand({ QueueUrl: queueUrl, MessageBody: body }));
  };
}

/**
 * Storage wiring from the api package, on the BlanketRun table (TABLE_NAME):
 *  - saveNeed: repo.upsertNeed (source telegram/voice, idempotent on the update_id key);
 *  - store: DynamoDB ChatStore (hashed chat keys, TTLs);
 *  - resolveShelterToken: the token-card code (BR-XXXX) -> shelter id, as GET /tokens/{code}.
 */
export async function createStorageWiring(): Promise<StorageWiring> {
  const [{ makeDocClient, TABLE_NAME }, { createRepo }, { createTokenResolver, createDynamoTokenStore, loadTokenKey }, { createNightStore }, { createGetNight }, { createDynamoChatStore }, { createSaveNeed }, shelters] =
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
  // HMAC key for token cards (SSM in Lambda; TOKEN_KEY in dev/tests) and the revocation list.
  if (process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.TOKEN_KEY_PARAM) await loadTokenKey();
  const resolve = createTokenResolver(shelters, createDynamoTokenStore(client, TABLE_NAME));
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

/** Production dependencies: storage from the api package plus Telegram, Bedrock, Transcribe and Polly. */
async function buildDeps(wiring?: StorageWiring): Promise<TelegramDeps> {
  wiring ??= await createStorageWiring();
  const [{ extractNeed, bedrockConverse }, voice] = await Promise.all([import('./extract.js'), import('./voice.js')]);
  // Fail closed: the chat-id pepper comes from SSM, never the public default (set before any chatKey call).
  if (process.env.CHAT_KEY_PEPPER_PARAM && !process.env.CHAT_KEY_PEPPER) setChatPepper(await ssmParam(process.env.CHAT_KEY_PEPPER_PARAM)());
  const token = await ssmParam(process.env.TELEGRAM_TOKEN_PARAM ?? '/blanket-run/telegram-token')();
  const converse = bedrockConverse();
  const enqueue = sqsEnqueue();
  return {
    ...wiring,
    getSecret: ssmParam(process.env.TELEGRAM_SECRET_PARAM ?? '/blanket-run/telegram-secret'),
    telegram: createTelegramApi(token),
    extract: (text, opts) => extractNeed(text, { converse }, opts),
    transcribe: (ogg, opts) => voice.transcribe(ogg, opts),
    speak: (text) => voice.speak(text),
    ...(enqueue ? { enqueue } : {}),
  };
}

/**
 * Builds the production webhook handler. The storage pieces (saveNeed, the chat store, token lookup)
 * come from the api package's repo, wired in by infra.
 */
export async function createDefaultHandler(wiring?: StorageWiring) {
  return createTelegramHandler(await buildDeps(wiring));
}

type Built = { webhook: ReturnType<typeof createTelegramHandler>; worker: ReturnType<typeof createTelegramWorker> };
let built: Promise<Built> | undefined;

/** Lambda entry: the function URL webhook and the SQS voice queue (same function, told apart by event shape). */
export async function handler(event: APIGatewayProxyEventV2 | SQSEvent): Promise<APIGatewayProxyResultV2 | SQSBatchResponse> {
  built ??= buildDeps()
    .then((deps) => ({ webhook: createTelegramHandler(deps), worker: createTelegramWorker(deps) }))
    .catch((e) => { built = undefined; throw e; });
  const b = await built;
  return 'Records' in event && Array.isArray(event.Records) ? b.worker(event) : b.webhook(event as APIGatewayProxyEventV2);
}
