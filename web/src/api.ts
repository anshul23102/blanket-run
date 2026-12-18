/**
 * Typed client for the Task 4 routes. Reads go straight to the transport;
 * writes go through the IndexedDB outbox, so they survive no network and a
 * reload, and a claim is always retried with the same claimId.
 *
 * Transport: VITE_API_URL set → fetch against the real API (with the dev role
 * in `x-dev-role` until Cognito is wired). Unset, or "Try the demo" → the
 * in-browser demo backend (mock.ts), labelled "Demo data" in the UI.
 */
import type { Counts, ItemType } from '@br/core';
import { attachOutbox, createOutbox, uuid, type EnqueueResult, type Outbox, type OutboxRequest, type SendResult } from './outbox';
import { createMock, type Mock } from './mock';
import type {
  BoardNeed, BoardView, Claim, ClaimReason, ColdNight, Coverage, NeedInput, RedirectEvent, Role, RunsView, ShelterView, Stock, TokenView,
} from './types';

export const API_URL: string | undefined = import.meta.env.VITE_API_URL || undefined;
const DEMO_KEY = 'br-demo-mode';

export function isDemo(): boolean {
  return !API_URL || localStorage.getItem(DEMO_KEY) === '1';
}
export function setDemo(on: boolean) {
  if (on) localStorage.setItem(DEMO_KEY, '1');
  else localStorage.removeItem(DEMO_KEY);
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

interface Reply {
  status: number;
  body: unknown;
}
type Transport = (method: 'GET' | 'POST', path: string, body: unknown, role: Role | 'public') => Promise<Reply>;

const httpTransport: Transport = async (method, path, body, role) => {
  const headers: Record<string, string> = { 'x-dev-role': role, 'x-dev-user': deviceId() };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (body && typeof body === 'object' && 'claimId' in body) headers['idempotency-key'] = String((body as { claimId: string }).claimId);
  const res = await fetch(`${API_URL!.replace(/\/$/, '')}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }
  return { status: res.status, body: parsed };
};

let mock: Mock | null = null;
const changeListeners = new Set<() => void>();
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('br-demo') : null;
channel?.addEventListener('message', () => changeListeners.forEach((fn) => fn()));

export function getMock(): Mock {
  mock ??= createMock({
    storage: localStorage,
    onChange: () => {
      channel?.postMessage('change');
      changeListeners.forEach((fn) => fn());
    },
  });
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
  return getMock().handle({ method, path, body, role, userId: deviceId() });
};

const transport: Transport = (...args) => (isDemo() ? mockTransport : httpTransport)(...args);

async function get<T>(path: string, role: Role | 'public'): Promise<T> {
  const r = await transport('GET', path, undefined, role);
  if (r.status >= 400) throw new HttpError(r.status, r.body);
  return r.body as T;
}

/* ---------- writes: through the outbox ---------- */

const ROLE_FOR_KIND: Record<string, Role> = {
  claim: 'volunteer', picked: 'volunteer', delivered: 'volunteer', need: 'shelter', confirm: 'shelter', close: 'shelter', stock: 'point',
};

async function send(req: OutboxRequest): Promise<SendResult> {
  let r: Reply;
  try {
    r = await transport('POST', req.path, req.body, ROLE_FOR_KIND[req.kind] ?? 'public');
  } catch {
    return { status: 'retry' };
  }
  if (r.status >= 500 || r.status === 408 || r.status === 429) return { status: 'retry' };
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
  night: () => get<ColdNight>('/night', 'public'),
  board: () => get<BoardView>('/board', 'coordinator'),
  runs: (from?: { lat: number; lon: number }) =>
    get<RunsView | RunsView['runs']>(from ? `/runs?lat=${from.lat.toFixed(4)}&lon=${from.lon.toFixed(4)}` : '/runs', 'volunteer').then(
      (r): RunsView => (Array.isArray(r) ? { runs: r } : r),
    ),
  token: (code: string) => get<TokenView>(`/tokens/${encodeURIComponent(code)}`, 'public'),

  /* Proposed additions for Task 4 (not in its route table yet). Each falls back quietly on a 404. */
  myClaims: () => get<{ claims: Claim[] }>('/claims/mine', 'volunteer').then((r) => r.claims).catch(() => [] as Claim[]),
  volEvents: (since: string) =>
    get<{ events: RedirectEvent[] }>(`/vol/${deviceId()}/events?since=${encodeURIComponent(since)}`, 'volunteer').then((r) => r.events).catch(() => [] as RedirectEvent[]),
  shelterView: (shelterId: string) =>
    get<ShelterView>(`/shelters/${shelterId}/view`, 'shelter').catch((): ShelterView => ({ need: null, incoming: [] })),
  coverage: () => get<{ coverage: Coverage[] }>('/coverage', 'volunteer').then((r) => r.coverage).catch(() => [] as Coverage[]),

  async claim(input: ClaimInput, claimId = uuid()): Promise<ClaimOutcome> {
    const res = await write('claim', '/claims', { claimId, ...input }, claimId);
    if (res.status === 'queued') return { kind: 'queued', claimId };
    if (res.status === 'sent') return { kind: 'ok', claim: (res.response as { claim: Claim }).claim };
    if (res.httpStatus === 409) return { kind: 'conflict', reason: ((res.response as { reason?: ClaimReason })?.reason ?? 'stock') };
    return { kind: 'error' };
  },
  picked: (claimId: string) => write('picked', `/claims/${claimId}/picked`, {}, `picked-${claimId}`),
  delivered: (claimId: string, quiet?: { asleep: number; woke: number; by: string }) =>
    write('delivered', `/claims/${claimId}/delivered`, quiet ?? {}, `delivered-${claimId}`),
  postNeed: (input: NeedInput) => write('need', '/needs', input),
  confirm: (needId: string, received: Counts) => write('confirm', `/needs/${needId}/confirm`, { received }),
  close: (needId: string, reason?: string) => write('close', `/needs/${needId}/close`, reason ? { reason } : {}),
  putStock: (pointId: string, counts: Counts) => write('stock', `/stock/${pointId}`, { counts }),
};

export type { BoardNeed, Stock };
