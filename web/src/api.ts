/**
 * Typed client for the Task 4 routes. Reads go straight to the transport;
 * writes go through the IndexedDB outbox, so they survive no network and a
 * reload, and a claim is always retried with the same claimId.
 *
 * Transport: VITE_API_URL set → fetch against the real API with the Cognito ID token
 * (auth.ts; the sign-in screen opens when a protected call has no session). A dev build
 * with no Cognito config falls back to the local server's x-dev-* headers. Unset, or
 * "Try the demo" → the in-browser demo backend (mock.ts), labelled "Demo data" in the UI,
 * which never talks to a server.
 */
import { importWithRetry } from './lib/lazy-retry';
import type { ConditionsReply } from './lib/conditions';
import type { Counts, ItemType } from '@br/core';
import { attachOutbox, createOutbox, uuid, type EnqueueResult, type Outbox, type OutboxRequest, type SendResult } from './outbox';
import { authConfigFromEnv, createAuth, type Auth } from './auth';
import { createHttpTransport, type Reply, type Transport } from './http-transport';
import { runsPath } from './paths';
import { wireBody } from './wire';
import type { Mock } from './mock';
import { normalizeBoard } from './lib/board';
import type {
  BoardNeed, Claim, ClaimReason, ColdNight, Coverage, NeedInput, RedirectEvent, RescueVan, Role, RunsView, ShelterView, SightingKind, Stock, TokenView,
} from './types';

export const API_URL: string | undefined = import.meta.env.VITE_API_URL || undefined;
const DEMO_KEY = 'br-demo-mode';

export function isDemo(): boolean {
  return !API_URL || localStorage.getItem(DEMO_KEY) === '1';
}
export function setDemo(on: boolean) {
  if (on) localStorage.setItem(DEMO_KEY, '1');
  else localStorage.removeItem(DEMO_KEY);
  // Tell screens that hold a reading (night strip, live weather) to drop it and fetch from the other source.
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('br-demo-change'));
}

/** A random per-device id. Not a person: no name, no phone. */
export function deviceId(): string {
  let id = localStorage.getItem('br-device');
  if (!id) {
    id = `vol-${uuid().slice(0, 8)}`;
    localStorage.setItem('br-device', id);
  }
  return id;
}

export class HttpError extends Error {
  constructor(public status: number, public body: unknown) {
    super(`HTTP ${status}`);
  }
}

/* ---------- sign-in ---------- */

const authConfig = authConfigFromEnv(import.meta.env);
/** Null in demo builds and in a dev build pointed at the local server (x-dev-* headers). */
export const auth: Auth | null = authConfig ? createAuth({ config: authConfig }) : null;

export type AuthWhy = 'signin' | 'forbidden';
const authListeners = new Set<(why: AuthWhy) => void>();
/** The last "sign in" request that no listener has seen yet. The sign-in screen is a lazy chunk and can mount after the first protected call has already failed. */
let pendingAuth: AuthWhy | null = null;
/** The sign-in screen listens here; it opens when a protected call has no valid session. A request made before it subscribed is replayed once. */
export function onAuthRequired(fn: (why: AuthWhy) => void): () => void {
  authListeners.add(fn);
  if (pendingAuth) { const w = pendingAuth; pendingAuth = null; queueMicrotask(() => fn(w)); }
  return () => authListeners.delete(fn);
}
/** Signed in (or out): retry whatever was waiting for it. */
export function afterAuthChange() {
  pendingAuth = null;
  window.dispatchEvent(new Event('online')); // outbox flush + an immediate refresh of every live screen
}

const httpTransport: Transport = (...args) =>
  (httpTransportInstance ??= createHttpTransport({
    apiUrl: API_URL!,
    auth,
    dev: import.meta.env.DEV,
    deviceId,
    onAuthRequired: (why) => { if (authListeners.size === 0) pendingAuth = why; authListeners.forEach((fn) => fn(why)); },
  }))(...args);
let httpTransportInstance: Transport | undefined;

let mock: Mock | null = null;
const changeListeners = new Set<() => void>();
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('br-demo') : null;
channel?.addEventListener('message', () => changeListeners.forEach((fn) => fn()));

/** The in-browser demo backend is its own chunk (it carries the shelter data): a live visitor who never taps "Try the demo" never downloads it. */
let mockLoading: Promise<Mock> | null = null;
export function loadMock(): Promise<Mock> {
  // importWithRetry: a tab left open across a deploy asks for a hashed file that is gone; retry once, then reload once to get the new build.
  mockLoading ??= importWithRetry(() => import('./mock')).then(({ createMock }) => {
    mock ??= createMock({
      storage: localStorage,
      onChange: () => {
        channel?.postMessage('change');
        changeListeners.forEach((fn) => fn());
      },
    });
    return mock;
  }, (e) => { mockLoading = null; throw e; }); // a failed chunk load may be retried
  return mockLoading;
}
/** The demo backend if it is already loaded, else null (call `loadMock()` first). */
export function peekMock(): Mock | null {
  return mock;
}
/** Demo mode only: fires when any tab writes to the demo backend. */
export function onDemoChange(fn: () => void): () => void {
  changeListeners.add(fn);
  return () => changeListeners.delete(fn);
}

const mockTransport: Transport = async (method, path, body, role) => {
  await new Promise((r) => setTimeout(r, 120)); // a little latency so states are visible
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new TypeError('offline'); // honour airplane mode in the demo too
  return (await loadMock()).handle({ method, path, body, role, userId: deviceId() });
};

const transport: Transport = (...args) => (isDemo() ? mockTransport : httpTransport)(...args);

async function get<T>(path: string, role: Role | 'public'): Promise<T> {
  const r = await transport('GET', path, undefined, role);
  if (r.status >= 400) throw new HttpError(r.status, r.body);
  return r.body as T;
}

/** Fields /night adds beyond the core ColdNight (api/src/cold-check.ts); all optional. */
export interface NightExtras { source?: string; fetchedAt?: string; stale?: boolean; forecastMinC?: number; officialAlert?: boolean }

/** True when /feeds/current can succeed: demo (in-browser), a signed-in session, or a dev build using x-dev-* headers. */
export async function canReadFeeds(): Promise<boolean> {
  if (isDemo()) return true;
  if (!auth) return import.meta.env.DEV;
  try { return (await auth.idToken()) !== null; } catch { return false; }
}

/** The two feeds blocks as the API sends them (see lib/feeds.ts for what the screens use). */
export interface FeedsReply {
  alerts?: unknown[];
  occupancy?: { asOf: string | null; reporting: number; total: number; byShelter?: Record<string, number | null> } | null;
  air?: { aqi: number | null; asOf: string } | null;
}

/* ---------- writes: through the outbox ---------- */

const ROLE_FOR_KIND: Record<string, Role> = {
  claim: 'volunteer', picked: 'volunteer', delivered: 'volunteer', need: 'shelter', confirm: 'shelter', close: 'shelter', stock: 'point',
  sighting: 'volunteer', refusal: 'volunteer',
};

async function send(req: OutboxRequest): Promise<SendResult> {
  let r: Reply;
  try {
    // The outbox id is the retry key: the server turns a repeat of this request into a no-op.
    r = await transport('POST', req.path, wireBody(req, isDemo()), ROLE_FOR_KIND[req.kind] ?? 'public', { idemKey: req.id });
  } catch {
    return { status: 'retry' };
  }
  // 401: not signed in (yet): the write waits in the outbox until the user signs in.
  if (r.status >= 500 || r.status === 408 || r.status === 429 || r.status === 401) {
    return { status: 'retry', ...(r.retryAfterMs ? { retryAfterMs: r.retryAfterMs } : {}) };
  }
  if (r.status >= 400) return { status: 'rejected', httpStatus: r.status, response: r.body };
  return { status: 'sent', httpStatus: r.status, response: r.body };
}

type SettledFn = (req: OutboxRequest, res: Exclude<SendResult, { status: 'retry' }>) => void;
const settledListeners = new Set<SettledFn>();
let outbox: Outbox | null = null;

export function getOutbox(): Outbox {
  if (!outbox) {
    outbox = createOutbox({ send, dbName: 'blanket-run', onSettled: (req, res) => settledListeners.forEach((fn) => fn(req, res)) });
    attachOutbox(outbox, window);
  }
  return outbox;
}
/** Hear about queued writes that settle later (e.g. a claim sent after reconnecting gets a 409). */
export function onSettled(fn: SettledFn): () => void {
  settledListeners.add(fn);
  return () => settledListeners.delete(fn);
}

function write(kind: string, path: string, body: unknown, id = uuid()): Promise<EnqueueResult> {
  return getOutbox().enqueue({ id, kind, path, body });
}

export type ClaimOutcome =
  | { kind: 'ok'; claim: Claim }
  | { kind: 'conflict'; reason: ClaimReason }
  | { kind: 'queued'; claimId: string }
  | { kind: 'error' };

export interface ClaimInput {
  pointId: string;
  needId: string;
  item: ItemType;
  qty: number;
}

/* ---------- the client ---------- */

export const api = {
  night: () => get<ColdNight & NightExtras>('/night', 'public'),
  /** Live Delhi conditions (public): current temperature, feels-like, humidity, wind, air quality. */
  weather: () => get<ConditionsReply>('/weather', 'public'),
  board: () => get<unknown>('/board', 'coordinator').then(normalizeBoard),
  runs: (from?: { lat: number; lon: number }) =>
    get<RunsView | RunsView['runs']>(runsPath(from), 'volunteer').then(
      (r): RunsView => (Array.isArray(r) ? { runs: r } : r),
    ),
  token: (code: string) => get<TokenView>(`/tokens/${encodeURIComponent(code)}`, 'public'),
  /** Every shelter's current token-card code (coordinators; for printing). */
  tokens: () => get<{ tokens: { shelterId: string; code: string }[] }>('/tokens', 'coordinator').then((r) => r.tokens),

  /* Routes the web app polls. Each falls back quietly on a 404 (an older API). */
  myClaims: () => get<{ claims: Claim[] }>('/claims/mine', 'volunteer').then((r) => r.claims).catch(() => [] as Claim[]),
  volEvents: (since: string) =>
    get<{ events: RedirectEvent[] }>(`/vol/${deviceId()}/events?since=${encodeURIComponent(since)}`, 'volunteer').then((r) => r.events).catch(() => [] as RedirectEvent[]),
  shelterView: (shelterId: string) =>
    get<ShelterView>(`/shelters/${shelterId}/view`, 'shelter').catch((): ShelterView => ({ need: null, incoming: [] })),
  /**
   * Official alerts, shelter occupancy and air quality (best effort). The API wants a signed-in role, so with
   * no session we do not call it at all (it would be a guaranteed 401 in the console): null, and the
   * screens show "not available", never a made-up "no alerts".
   */
  async feeds(): Promise<FeedsReply | null> {
    if (!(await canReadFeeds())) return null;
    return get<FeedsReply>('/feeds/current', 'volunteer');
  },
  /** The 13 winter rescue vans. Tolerates a bare array or { vans }. */
  rescueVans: () => get<RescueVan[] | { vans: RescueVan[] }>('/rescue-vans', 'public').then((r) => (Array.isArray(r) ? r : r.vans ?? [])),
  /** Delete this person's data on the server. true = done; false = could not reach it or not signed in (the phone copy is still cleared). */
  async deleteMe(): Promise<boolean> {
    try {
      const r = await transport('DELETE', '/me', undefined, 'volunteer');
      return r.status >= 200 && r.status < 300;
    } catch {
      return false;
    }
  },
  coverage: () => get<{ coverage: Coverage[] }>('/coverage', 'volunteer').then((r) => r.coverage).catch(() => [] as Coverage[]),

  async claim(input: ClaimInput, claimId = uuid()): Promise<ClaimOutcome> {
    const res = await write('claim', '/claims', { claimId, ...input }, claimId);
    if (res.status === 'queued') return { kind: 'queued', claimId };
    if (res.status === 'sent') return { kind: 'ok', claim: (res.response as { claim: Claim }).claim };
    if (res.httpStatus === 409) return { kind: 'conflict', reason: ((res.response as { reason?: ClaimReason })?.reason ?? 'stock') };
    return { kind: 'error' };
  },
  /**
   * Coordinator only: clear the "needs review" hold on an over-capacity request so volunteers can see it
   * (POST /needs/{id}/approve). Sent at once, not queued: the coordinator is looking at the screen and is told the result.
   * Demo mode runs against the in-browser demo backend and never touches a server.
   */
  async approveNeed(needId: string): Promise<'ok' | 'forbidden' | 'offline' | 'error'> {
    try {
      const r = await transport('POST', `/needs/${encodeURIComponent(needId)}/approve`, {}, 'coordinator', { idemKey: `approve-${needId}` });
      if (r.status >= 200 && r.status < 300) return 'ok';
      return r.status === 401 || r.status === 403 ? 'forbidden' : 'error';
    } catch {
      return 'offline';
    }
  },
  picked: (claimId: string) => write('picked', `/claims/${claimId}/picked`, {}, `picked-${claimId}`),
  delivered: (claimId: string, quiet?: { asleep: number; woke: number; by: string }) =>
    write('delivered', `/claims/${claimId}/delivered`, quiet ?? {}, `delivered-${claimId}`),
  postNeed: (input: NeedInput) => write('need', '/needs', input),
  confirm: (needId: string, received: Counts) => write('confirm', `/needs/${needId}/confirm`, { received }),
  close: (needId: string, reason?: string) => write('close', `/needs/${needId}/close`, reason ? { reason } : {}),
  putStock: (pointId: string, counts: Counts) => write('stock', `/stock/${pointId}`, { counts }),
  /** "Eviction seen here / moved / cleared": a kind and a time, nothing else. Saved on the phone first. */
  sighting: (clusterId: string, kind: SightingKind) => write('sighting', `/clusters/${encodeURIComponent(clusterId)}/sighting`, { kind }),
  /** "A shelter asked for ID": one tap, counts only. No who, no which ID. */
  idRefusal: (shelterId: string | null) => write('refusal', '/refusals', shelterId ? { shelterId } : {}),
};

export type { BoardNeed, Stock };
