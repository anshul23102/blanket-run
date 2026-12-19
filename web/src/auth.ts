/**
 * Sign-in against Amazon Cognito with plain fetch (no SDK, so the bundle stays small).
 *
 * Flow: choice-based USER_AUTH with the PASSWORD challenge (the app client has ALLOW_USER_AUTH), plus
 * NEW_PASSWORD_REQUIRED for admin-created accounts that start with a temporary password. The API wants
 * the ID token (it carries the groups and custom:shelterId / custom:pointId), so that is what we send.
 *
 * Only the tokens are kept (localStorage): no email, no password. The API verifies every token; the
 * decoding here is only to read the expiry and the groups for the UI.
 */
export interface AuthStorage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}
export interface AuthConfig { region: string; clientId: string }
export type SignInResult =
  | { status: 'ok' }
  | { status: 'new_password'; session: string; username: string }
  | { status: 'error'; code: string };
export interface AuthSession { sub: string; groups: string[] }

export interface Auth {
  signIn(username: string, password: string): Promise<SignInResult>;
  newPassword(username: string, session: string, password: string): Promise<SignInResult>;
  /** A valid ID token (refreshing it when it is about to expire), or null when signed out. */
  idToken(): Promise<string | null>;
  /** Forces a refresh (after a 401). Null, and signed out, when it fails. */
  refresh(): Promise<string | null>;
  session(): AuthSession | null;
  signOut(): void;
  onChange(fn: () => void): () => void;
}

const KEY = 'br-auth';
const SKEW_MS = 60_000;

/** Reads the payload of a JWT without verifying it. */
export function decodeJwt(token: string): Record<string, unknown> | null {
  const part = token.split('.')[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64);
    const json = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    const v = JSON.parse(json);
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function authConfigFromEnv(env: { VITE_COGNITO_CLIENT_ID?: string; VITE_COGNITO_REGION?: string; VITE_COGNITO_USER_POOL_ID?: string }): AuthConfig | null {
  const clientId = env.VITE_COGNITO_CLIENT_ID;
  const region = env.VITE_COGNITO_REGION ?? env.VITE_COGNITO_USER_POOL_ID?.split('_')[0];
  return clientId && region ? { clientId, region } : null;
}

export function createAuth(opts: { config: AuthConfig; fetchFn?: typeof fetch; storage?: AuthStorage; now?: () => number }): Auth {
  const { config } = opts;
  const fetchFn = opts.fetchFn ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const storage = opts.storage ?? localStorage;
  const now = opts.now ?? Date.now;
  const listeners = new Set<() => void>();
  const changed = () => listeners.forEach((fn) => fn());
  let refreshing: Promise<string | null> | null = null;

  async function call(target: string, body: Record<string, unknown>): Promise<{ ok: boolean; json: Record<string, any> }> {
    const res = await fetchFn(`https://cognito-idp.${config.region}.amazonaws.com/`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-amz-json-1.1', 'x-amz-target': `AWSCognitoIdentityProviderService.${target}` },
      body: JSON.stringify({ ClientId: config.clientId, ...body }),
    });
    let json: Record<string, any> = {};
    try { json = await res.json(); } catch { /* empty body */ }
    return { ok: res.ok, json };
  }

  const read = (): { idToken: string; refreshToken: string } | null => {
    try {
      const v = JSON.parse(storage.getItem(KEY) ?? 'null');
      return v && typeof v.idToken === 'string' && typeof v.refreshToken === 'string' ? v : null;
    } catch { return null; }
  };
  const write = (idToken: string, refreshToken: string) => { storage.setItem(KEY, JSON.stringify({ idToken, refreshToken })); changed(); };

  function finish(json: Record<string, any>, username: string): SignInResult {
    const r = json.AuthenticationResult;
    if (r?.IdToken) {
      write(r.IdToken, r.RefreshToken ?? read()?.refreshToken ?? '');
      return { status: 'ok' };
    }
    if (json.ChallengeName === 'NEW_PASSWORD_REQUIRED' && typeof json.Session === 'string') {
      return { status: 'new_password', session: json.Session, username };
    }
    return { status: 'error', code: String(json.ChallengeName ?? 'unsupported_challenge') };
  }
  const errorCode = (json: Record<string, any>) => String(json.__type ?? 'error').split('#').pop()!;

  async function signIn(username: string, password: string): Promise<SignInResult> {
    try {
      const a = await call('InitiateAuth', { AuthFlow: 'USER_AUTH', AuthParameters: { USERNAME: username, PREFERRED_CHALLENGE: 'PASSWORD' } });
      if (!a.ok) return { status: 'error', code: errorCode(a.json) };
      if (a.json.ChallengeName !== 'PASSWORD') return finish(a.json, username);
      const b = await call('RespondToAuthChallenge', {
        ChallengeName: 'PASSWORD', Session: a.json.Session, ChallengeResponses: { USERNAME: username, PASSWORD: password },
      });
      return b.ok ? finish(b.json, username) : { status: 'error', code: errorCode(b.json) };
    } catch {
      return { status: 'error', code: 'network' };
    }
  }

  async function newPassword(username: string, session: string, password: string): Promise<SignInResult> {
    try {
      const r = await call('RespondToAuthChallenge', {
        ChallengeName: 'NEW_PASSWORD_REQUIRED', Session: session, ChallengeResponses: { USERNAME: username, NEW_PASSWORD: password },
      });
      return r.ok ? finish(r.json, username) : { status: 'error', code: errorCode(r.json) };
    } catch {
      return { status: 'error', code: 'network' };
    }
  }

  function signOut() { storage.removeItem(KEY); changed(); }

  function refresh(): Promise<string | null> {
    const cur = read();
    if (!cur?.refreshToken) { signOut(); return Promise.resolve(null); }
    refreshing ??= (async () => {
      try {
        const r = await call('InitiateAuth', { AuthFlow: 'REFRESH_TOKEN_AUTH', AuthParameters: { REFRESH_TOKEN: cur.refreshToken } });
        const id = r.json.AuthenticationResult?.IdToken as string | undefined;
        if (!r.ok || !id) { signOut(); return null; }
        write(id, r.json.AuthenticationResult?.RefreshToken ?? cur.refreshToken);
        return id;
      } catch {
        return null; // offline: keep the session, the caller retries later
      } finally {
        refreshing = null;
      }
    })();
    return refreshing;
  }

  async function idToken(): Promise<string | null> {
    const cur = read();
    if (!cur) return null;
    const exp = Number(decodeJwt(cur.idToken)?.exp) * 1000;
    if (Number.isFinite(exp) && now() < exp - SKEW_MS) return cur.idToken;
    return refresh();
  }

  function session(): AuthSession | null {
    const cur = read();
    const c = cur ? decodeJwt(cur.idToken) : null;
    if (!c || typeof c.sub !== 'string') return null;
    const g = c['cognito:groups'];
    return { sub: c.sub, groups: Array.isArray(g) ? g.map(String) : [] };
  }

  return {
    signIn, newPassword, idToken, refresh, session, signOut,
    onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  };
}
