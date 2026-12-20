/**
 * Offline-first write queue. Every write (claim, picked, delivered, need, stock)
 * is saved to IndexedDB first, then sent. A network failure or a 5xx/429 leaves it queued;
 * it is retried when the app opens, on the browser's `online` event, when the tab becomes visible,
 * and on a timer: exponential backoff with full jitter (250 ms to 60 s), never sooner than the
 * server's Retry-After. A claim still queued after 10 minutes is dropped (the volunteer is asked again);
 * any other request after 48 hours (dead-letter, reported through onSettled as 410).
 *
 * The queue key is the request id (for a claim, the claimId), so a double tap
 * or a retry after a flaky 2G round trip never creates a second request, and
 * the server sees the same idempotency key every time.
 */

export interface OutboxRequest {
  id: string;
  kind: string;
  path: string;
  body: unknown;
  createdAt: number;
  attempts: number;
}

export type SendResult =
  | { status: 'sent'; httpStatus: number; response: unknown }
  | { status: 'rejected'; httpStatus: number; response: unknown }
  | { status: 'retry'; retryAfterMs?: number };

export type EnqueueResult = Exclude<SendResult, { status: 'retry' }> | { status: 'queued' };

export type Sender = (req: OutboxRequest) => Promise<SendResult>;

export interface Outbox {
  enqueue(req: { id: string; kind: string; path: string; body: unknown }): Promise<EnqueueResult>;
  flush(): Promise<void>;
  /** Resolves once any in-flight flush has finished. */
  idle(): Promise<void>;
  pending(): Promise<OutboxRequest[]>;
  subscribe(fn: () => void): () => void;
}

const STORE = 'outbox';

/** A claim that could not be sent for this long is stale: the stock was probably given to someone else. */
export const CLAIM_MAX_QUEUE_MS = 10 * 60_000;

/**
 * Dead-letter for everything else (picked, delivered, need, stock...): after 48 hours of failing the request is
 * given up with a 410 `queued_too_long`, through the same `onSettled` path as a claim, so the UI can say so.
 * A request the server keeps answering with 5xx would otherwise retry for ever (once a minute at most).
 */
export const MAX_QUEUE_MS = 48 * 3_600_000;

/** Full jitter: a random delay up to min(60 s, 1 s x 2^attempts), at least 250 ms. */
export function backoffDelay(attempts: number, random: () => number = Math.random): number {
  return Math.max(250, random() * Math.min(60_000, 1000 * 2 ** attempts));
}

/** Requests that must stay in order (a claim, then its picked/delivered; a need, then its confirm). */
function groupOf(req: OutboxRequest): string {
  const b = req.body as { claimId?: string; id?: string } | null;
  if (req.kind === 'claim') return `claim:${b?.claimId ?? req.id}`;
  const c = /^\/claims\/([^/]+)\//.exec(req.path);
  if (c) return `claim:${c[1]}`;
  const n = /^\/needs\/([^/]+)/.exec(req.path);
  if (n) return `need:${n[1]}`;
  if (req.kind === 'need') return `need:${b?.id ?? req.id}`;
  return req.id;
}

const defaultSchedule = (fn: () => void, ms: number): (() => void) => {
  const h = setTimeout(fn, ms);
  (h as unknown as { unref?: () => void }).unref?.();
  return () => clearTimeout(h);
};

function openDb(idb: IDBFactory, name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = idb.open(name, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx<T>(db: IDBDatabase, mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const r = run(t.objectStore(STORE));
    t.oncomplete = () => resolve(r.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export function createOutbox(opts: {
  send: Sender;
  dbName?: string;
  idb?: IDBFactory;
  now?: () => number;
  random?: () => number;
  /** Runs `fn` after `ms`; returns a cancel function. Injectable for tests. */
  schedule?: (fn: () => void, ms: number) => () => void;
  onSettled?: (req: OutboxRequest, res: Exclude<SendResult, { status: 'retry' }>) => void;
}): Outbox {
  const idb = opts.idb ?? globalThis.indexedDB;
  const now = opts.now ?? Date.now;
  const random = opts.random ?? Math.random;
  const schedule = opts.schedule ?? defaultSchedule;
  let cancelTimer: (() => void) | null = null;
  const dbp = openDb(idb, opts.dbName ?? 'blanket-run');
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((fn) => fn());
  /** Results for requests settled during a flush, so enqueue() can report its own. */
  const results = new Map<string, Exclude<SendResult, { status: 'retry' }>>();
  let running: Promise<void> | null = null;

  async function pending(): Promise<OutboxRequest[]> {
    const db = await dbp;
    const all = await tx<OutboxRequest[]>(db, 'readonly', (s) => s.getAll() as IDBRequest<OutboxRequest[]>);
    return all.sort((a, b) => a.createdAt - b.createdAt);
  }

  function arm(ms: number) {
    cancelTimer?.();
    cancelTimer = schedule(() => {
      cancelTimer = null;
      void flush();
    }, ms);
  }

  async function settle(db: IDBDatabase, req: OutboxRequest, res: Exclude<SendResult, { status: 'retry' }>) {
    await tx(db, 'readwrite', (s) => s.delete(req.id));
    results.set(req.id, res);
    opts.onSettled?.(req, res);
    notify();
  }

  async function drain(): Promise<void> {
    const db = await dbp;
    const blocked = new Set<string>(); // groups with a request that is waiting to be retried
    let retryIn: number | null = null;
    for (const req of await pending()) {
      const group = groupOf(req);
      if (blocked.has(group)) continue; // keep order inside a group; other requests go on
      const age = now() - req.createdAt;
      if ((req.kind === 'claim' && age > CLAIM_MAX_QUEUE_MS) || age > MAX_QUEUE_MS) {
        await settle(db, req, { status: 'rejected', httpStatus: 410, response: { error: 'queued_too_long' } });
        continue;
      }
      let res: SendResult;
      try {
        res = await opts.send(req);
      } catch {
        res = { status: 'retry' };
      }
      if (res.status === 'retry') {
        const attempts = req.attempts + 1;
        await tx(db, 'readwrite', (s) => s.put({ ...req, attempts }));
        notify();
        blocked.add(group);
        const wait = Math.max(res.retryAfterMs ?? 0, backoffDelay(attempts, random));
        retryIn = retryIn === null ? wait : Math.min(retryIn, wait);
        continue;
      }
      await settle(db, req, res);
    }
    if (retryIn !== null) arm(retryIn);
  }

  /** Single flight: overlapping calls (open + online + a tap) share one drain. */
  function flush(): Promise<void> {
    if (!running) {
      cancelTimer?.(); // this pass re-arms the timer if anything is still waiting
      cancelTimer = null;
      running = drain().finally(() => {
        running = null;
      });
    }
    return running;
  }

  async function enqueue(input: { id: string; kind: string; path: string; body: unknown }): Promise<EnqueueResult> {
    const db = await dbp;
    const existing = await tx<OutboxRequest | undefined>(db, 'readonly', (s) => s.get(input.id) as IDBRequest<OutboxRequest | undefined>);
    if (!existing) {
      await tx(db, 'readwrite', (s) => s.put({ ...input, createdAt: now(), attempts: 0 } satisfies OutboxRequest));
      notify();
    }
    if (running) await running; // let an in-flight drain finish, then run one that sees this request
    await flush();
    const res = results.get(input.id);
    if (res) {
      results.delete(input.id);
      return res;
    }
    return { status: 'queued' };
  }

  return {
    enqueue,
    flush,
    pending,
    idle: async () => {
      while (running) await running;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

/** Retry on app open and whenever the browser reports the network is back. */
export function attachOutbox(
  outbox: Outbox,
  target: EventTarget = globalThis as unknown as EventTarget,
  doc: (EventTarget & { visibilityState?: string }) | undefined = (globalThis as { document?: EventTarget & { visibilityState?: string } }).document,
): () => void {
  const onOnline = () => void outbox.flush();
  const onVisible = () => { if (doc?.visibilityState !== 'hidden') void outbox.flush(); };
  target.addEventListener('online', onOnline);
  doc?.addEventListener('visibilitychange', onVisible);
  void outbox.flush();
  return () => {
    target.removeEventListener('online', onOnline);
    doc?.removeEventListener('visibilitychange', onVisible);
  };
}

export function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
