/**
 * Offline-first write queue. Every write (claim, picked, delivered, need, stock)
 * is saved to IndexedDB first, then sent. A network failure leaves it queued;
 * it is retried when the app opens and on the browser's `online` event.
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
  | { status: 'retry' };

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
  onSettled?: (req: OutboxRequest, res: Exclude<SendResult, { status: 'retry' }>) => void;
}): Outbox {
  const idb = opts.idb ?? globalThis.indexedDB;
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

  async function drain(): Promise<void> {
    const db = await dbp;
    for (const req of await pending()) {
      let res: SendResult;
      try {
        res = await opts.send(req);
      } catch {
        res = { status: 'retry' };
      }
      if (res.status === 'retry') {
        await tx(db, 'readwrite', (s) => s.put({ ...req, attempts: req.attempts + 1 }));
        notify();
        return; // the network is down: keep order, try again later
      }
      await tx(db, 'readwrite', (s) => s.delete(req.id));
      results.set(req.id, res);
      opts.onSettled?.(req, res);
      notify();
    }
  }

  /** Single flight: overlapping calls (open + online + a tap) share one drain. */
  function flush(): Promise<void> {
    if (!running) {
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
      await tx(db, 'readwrite', (s) => s.put({ ...input, createdAt: Date.now(), attempts: 0 } satisfies OutboxRequest));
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
export function attachOutbox(outbox: Outbox, target: EventTarget = globalThis as unknown as EventTarget): () => void {
  const onOnline = () => void outbox.flush();
  target.addEventListener('online', onOnline);
  void outbox.flush();
  return () => target.removeEventListener('online', onOnline);
}

export function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
