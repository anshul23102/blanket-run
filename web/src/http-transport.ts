/**
 * The real-API transport: fetch with the Cognito ID token (Bearer), an idempotency-key on every write,
 * and Retry-After read from 429/503. The x-dev-* headers exist only in a dev build with no sign-in, for
 * the local server (DEV_AUTH). In production they are never sent.
 */
import type { Role } from './types';

export interface Reply { status: number; body: unknown; retryAfterMs?: number }
export interface SendMeta { idemKey?: string }
export type Transport = (method: 'GET' | 'POST' | 'DELETE', path: string, body: unknown, role: Role | 'public', meta?: SendMeta) => Promise<Reply>;

export interface AuthLike {
  idToken(): Promise<string | null>;
  refresh(): Promise<string | null>;
}

export function createHttpTransport(opts: {
  apiUrl: string;
  fetchFn?: typeof fetch;
  auth: AuthLike | null;
  dev: boolean;
  deviceId: () => string;
  /** Called when the user has to sign in ('signin') or this account may not do this ('forbidden'). */
  onAuthRequired: (why: 'signin' | 'forbidden') => void;
}): Transport {
  const base = opts.apiUrl.replace(/\/$/, '');
  const doFetch = opts.fetchFn ?? ((...a: Parameters<typeof fetch>) => fetch(...a));

  return async (method, path, body, role, meta) => {
    const protectedRoute = role !== 'public';
    let token = opts.auth ? await opts.auth.idToken() : null;
    if (!token && protectedRoute && !opts.dev) {
      opts.onAuthRequired('signin');
      throw new Error('auth_required');
    }

    const send = async (tok: string | null): Promise<Response> => {
      const headers: Record<string, string> = {};
      if (tok) headers.authorization = `Bearer ${tok}`;
      else if (opts.dev) {
        headers['x-dev-role'] = role; headers['x-dev-user'] = opts.deviceId();
        // A dev build against the local server has no Cognito claims: the caretaker's shelter / the point's id
        // come from localStorage (br-my-shelter, br-my-point), or those roles would always get 403.
        let sh: string | null | undefined; let pt: string | null | undefined;
        try { sh = localStorage.getItem('br-my-shelter'); pt = localStorage.getItem('br-my-point'); } catch { /* no storage: no extra headers */ }
        if (sh) headers['x-dev-shelter'] = sh;
        if (pt) headers['x-dev-point'] = pt;
      }
      if (body !== undefined) headers['content-type'] = 'application/json';
      if (method === 'POST') {
        const key = meta?.idemKey ?? (body && typeof body === 'object' && 'claimId' in body ? String((body as { claimId: string }).claimId) : undefined);
        if (key) headers['idempotency-key'] = key;
      }
      // A request that never answers must not stall the outbox (it drains one request at a time): give up and let it retry.
      const signal = typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(method === 'GET' ? 15_000 : 20_000) : undefined;
      return doFetch(`${base}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), ...(signal ? { signal } : {}) });
    };

    let res = await send(token);
    if (res.status === 401 && token && opts.auth) {
      const fresh = await opts.auth.refresh();
      if (fresh) { token = fresh; res = await send(fresh); }
      if (res.status === 401) opts.onAuthRequired('signin');
    } else if (res.status === 403 && token && protectedRoute) {
      opts.onAuthRequired('forbidden');
    }

    const text = await res.text();
    let parsed: unknown = null;
    try { parsed = text ? JSON.parse(text) : null; } catch { parsed = text; }
    const ra = Number(res.headers.get('retry-after'));
    return { status: res.status, body: parsed, ...(Number.isFinite(ra) && ra > 0 && res.headers.get('retry-after') ? { retryAfterMs: ra * 1000 } : {}) };
  };
}
