/**
 * Storage safety, run once before anything else reads localStorage.
 *  1. Storage that is blocked (some privacy modes throw on access) or full (setItem throws): swap in an in-memory store, so
 *     the app works for this visit instead of crashing on its first `localStorage.getItem`.
 *  2. Values that were corrupted or hand-edited (a language that is neither hi nor en, JSON that no longer parses, an object where
 *     a list belongs): remove just that key. Nothing else is touched; the person is never signed out by this.
 */

type Kind = 'array' | 'object';
/** Keys that hold JSON, and the shape the app expects. Auth tokens (br-auth) are left to auth.ts, which already validates them. */
const JSON_KEYS: Record<string, Kind> = {
  'br-my-claims': 'array',
  'br-redirects-seen': 'array',
  'br-alert-centre': 'array',
  'br-dash-sample': 'object',
  'br-board-sample': 'object',
  'br.nearby.occ.v1': 'object',
  'br-demo-v3': 'object',
};
/** Keys with a fixed set of values. */
const ENUM_KEYS: Record<string, string[]> = {
  'br-lang': ['hi', 'en'],
  'br-theme': ['day', 'night'],
  'br-role': ['coordinator', 'volunteer', 'shelter', 'point'],
  'br-dual': ['1'],
  'br-demo-mode': ['1'],
  'br-low-power': ['0', '1'],
};

/** Remove corrupted values from `ls`. Returns the keys removed. */
export function repairStorage(ls: Pick<Storage, 'getItem' | 'removeItem'>): string[] {
  const removed: string[] = [];
  const drop = (k: string) => { try { ls.removeItem(k); removed.push(k); } catch { /* read-only: the readers' own try/catch handles it */ } };
  for (const [k, kind] of Object.entries(JSON_KEYS)) {
    let raw: string | null;
    try { raw = ls.getItem(k); } catch { return removed; }
    if (raw === null) continue;
    try {
      const v: unknown = JSON.parse(raw);
      const ok = kind === 'array' ? Array.isArray(v) : !!v && typeof v === 'object' && !Array.isArray(v);
      if (!ok) drop(k);
    } catch { drop(k); }
  }
  for (const [k, allowed] of Object.entries(ENUM_KEYS)) {
    let raw: string | null;
    try { raw = ls.getItem(k); } catch { return removed; }
    if (raw !== null && !allowed.includes(raw)) drop(k);
  }
  return removed;
}

/** A Storage that lives only as long as the page. */
export function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k) => (m.has(k) ? m.get(k)! : null),
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => { m.delete(k); },
    setItem: (k, v) => { m.set(String(k), String(v)); },
  } as Storage;
}

/** True when localStorage can be read and written. */
export function storageWorks(get: () => Storage = () => window.localStorage): boolean {
  try {
    const s = get();
    s.setItem('br-probe', '1');
    s.removeItem('br-probe');
    return true;
  } catch { return false; }
}

export function installStorageGuard(): void {
  if (typeof window === 'undefined') return;
  if (!storageWorks()) {
    try { Object.defineProperty(window, 'localStorage', { value: memoryStorage(), configurable: true }); } catch { /* cannot replace: the readers' own try/catch is the fallback */ }
    return;
  }
  repairStorage(window.localStorage);
}

installStorageGuard();
