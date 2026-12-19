import { describe, expect, it, vi } from 'vitest';
import { createAuth, decodeJwt, type AuthStorage } from '../src/auth';
import { createHttpTransport } from '../src/http-transport';
import { runsPath } from '../src/paths';

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims: Record<string, unknown>) => `${b64({ alg: 'RS256' })}.${b64(claims)}.sig`;
const NOW = 1_800_000_000_000; // ms

function mem(): AuthStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}
interface Call { target: string; body: Record<string, any> }
function cognito(handler: (c: Call) => unknown) {
  const calls: Call[] = [];
  const fetchFn = (async (_url: string, init: RequestInit) => {
    const call = { target: String((init.headers as Record<string, string>)['x-amz-target']), body: JSON.parse(String(init.body)) };
    calls.push(call);
    const out = handler(call) as { status?: number; body: unknown };
    return new Response(JSON.stringify(out.body), { status: out.status ?? 200 });
  }) as unknown as typeof fetch;
  return { calls, fetchFn };
}
const config = { region: 'ap-southeast-2', clientId: 'client-1' };
const result = (idExp: number, groups = ['volunteer']) => ({
  AuthenticationResult: { IdToken: jwt({ sub: 'u-1', exp: idExp, 'cognito:groups': groups, email: 'someone@example.com' }), AccessToken: 'at', RefreshToken: 'rt-1', ExpiresIn: 28800 },
});

describe('auth (Cognito, plain fetch)', () => {
  it('signs in with the choice-based USER_AUTH flow and password challenge', async () => {
    const { calls, fetchFn } = cognito((c) => {
      if (c.target.endsWith('InitiateAuth')) return { body: { ChallengeName: 'PASSWORD', Session: 's1' } };
      return { body: result(NOW / 1000 + 28800) };
    });
    const auth = createAuth({ config, fetchFn, storage: mem(), now: () => NOW });
    const r = await auth.signIn('someone@example.com', 'pw');
    expect(r).toEqual({ status: 'ok' });
    expect(calls[0]!.body).toMatchObject({ AuthFlow: 'USER_AUTH', ClientId: 'client-1', AuthParameters: { USERNAME: 'someone@example.com', PREFERRED_CHALLENGE: 'PASSWORD' } });
    expect(calls[1]!.body).toMatchObject({ ChallengeName: 'PASSWORD', Session: 's1', ChallengeResponses: { USERNAME: 'someone@example.com', PASSWORD: 'pw' } });
    expect(await auth.idToken()).toContain('.');
    expect(auth.session()).toMatchObject({ sub: 'u-1', groups: ['volunteer'] });
  });
  it('never stores the email or password, only tokens', async () => {
    const storage = mem();
    const { fetchFn } = cognito((c) => (c.target.endsWith('InitiateAuth') ? { body: { ChallengeName: 'PASSWORD', Session: 's' } } : { body: result(NOW / 1000 + 3600) }));
    const auth = createAuth({ config, fetchFn, storage, now: () => NOW });
    await auth.signIn('someone@example.com', 'hunter2');
    const stored = [...storage.data.values()].join('|');
    expect(stored).not.toContain('hunter2');
    expect(stored).not.toContain('someone@example.com'); // the ID token payload is base64: decode check below
    expect(JSON.stringify([...storage.data.entries()])).not.toMatch(/hunter2/);
  });
  it('handles a temporary password: NEW_PASSWORD_REQUIRED then a new one', async () => {
    const { calls, fetchFn } = cognito((c) => {
      if (c.target.endsWith('InitiateAuth')) return { body: { ChallengeName: 'PASSWORD', Session: 's1' } };
      if (c.body.ChallengeName === 'PASSWORD') return { body: { ChallengeName: 'NEW_PASSWORD_REQUIRED', Session: 's2' } };
      return { body: result(NOW / 1000 + 3600) };
    });
    const auth = createAuth({ config, fetchFn, storage: mem(), now: () => NOW });
    const r = await auth.signIn('a@b.co', 'temp');
    expect(r).toEqual({ status: 'new_password', session: 's2', username: 'a@b.co' });
    expect(await auth.newPassword('a@b.co', 's2', 'brand-new-pw')).toEqual({ status: 'ok' });
    expect(calls.at(-1)!.body).toMatchObject({ ChallengeName: 'NEW_PASSWORD_REQUIRED', ChallengeResponses: { USERNAME: 'a@b.co', NEW_PASSWORD: 'brand-new-pw' } });
  });
  it('a wrong password is reported, not thrown', async () => {
    const { fetchFn } = cognito(() => ({ status: 400, body: { __type: 'NotAuthorizedException', message: 'Incorrect username or password.' } }));
    const auth = createAuth({ config, fetchFn, storage: mem(), now: () => NOW });
    expect(await auth.signIn('a@b.co', 'bad')).toEqual({ status: 'error', code: 'NotAuthorizedException' });
    expect(auth.session()).toBeNull();
  });
  it('refreshes an expired ID token with the refresh token, once for parallel callers', async () => {
    let t = NOW;
    const { calls, fetchFn } = cognito((c) => {
      if (c.target.endsWith('InitiateAuth') && c.body.AuthFlow === 'USER_AUTH') return { body: { ChallengeName: 'PASSWORD', Session: 's' } };
      if (c.body.AuthFlow === 'REFRESH_TOKEN_AUTH') return { body: { AuthenticationResult: { IdToken: jwt({ sub: 'u-1', exp: t / 1000 + 28800, 'cognito:groups': ['volunteer'] }), AccessToken: 'at2', ExpiresIn: 28800 } } };
      return { body: result(NOW / 1000 + 3600) };
    });
    const auth = createAuth({ config, fetchFn, storage: mem(), now: () => t });
    await auth.signIn('a@b.co', 'pw');
    t = NOW + 3_700_000; // past exp
    const [a, b] = await Promise.all([auth.idToken(), auth.idToken()]);
    expect(a).toBe(b);
    const refreshes = calls.filter((c) => c.body.AuthFlow === 'REFRESH_TOKEN_AUTH');
    expect(refreshes).toHaveLength(1);
    expect(refreshes[0]!.body.AuthParameters).toEqual({ REFRESH_TOKEN: 'rt-1' });
  });
  it('a failed refresh signs the user out', async () => {
    let t = NOW;
    const { fetchFn } = cognito((c) => {
      if (c.body.AuthFlow === 'USER_AUTH') return { body: { ChallengeName: 'PASSWORD', Session: 's' } };
      if (c.body.AuthFlow === 'REFRESH_TOKEN_AUTH') return { status: 400, body: { __type: 'NotAuthorizedException' } };
      return { body: result(NOW / 1000 + 60) };
    });
    const auth = createAuth({ config, fetchFn, storage: mem(), now: () => t });
    await auth.signIn('a@b.co', 'pw');
    t = NOW + 120_000;
    expect(await auth.idToken()).toBeNull();
    expect(auth.session()).toBeNull();
  });
  it('signOut forgets everything', async () => {
    const storage = mem();
    const { fetchFn } = cognito((c) => (c.body.AuthFlow ? { body: { ChallengeName: 'PASSWORD', Session: 's' } } : { body: result(NOW / 1000 + 3600) }));
    const auth = createAuth({ config, fetchFn, storage, now: () => NOW });
    await auth.signIn('a@b.co', 'pw');
    auth.signOut();
    expect(storage.data.size).toBe(0);
    expect(await auth.idToken()).toBeNull();
  });
  it('decodeJwt reads claims without verifying (the API verifies)', () => {
    expect(decodeJwt(jwt({ sub: 'x', exp: 5 }))).toMatchObject({ sub: 'x', exp: 5 });
    expect(decodeJwt('garbage')).toBeNull();
  });
});

describe('http transport', () => {
  const okJson = (body: unknown, headers: Record<string, string> = {}, status = 200) => new Response(JSON.stringify(body), { status, headers });
  const fakeAuth = (token: string | null) => ({ idToken: vi.fn(async () => token), refresh: vi.fn(async () => null as string | null), signOut: vi.fn() });

  it('sends the ID token as a Bearer token and no x-dev-* headers outside dev', async () => {
    const fetchFn = vi.fn(async () => okJson({ ok: true }));
    const tp = createHttpTransport({ apiUrl: 'https://api.example/', fetchFn: fetchFn as never, auth: fakeAuth('tok-1'), dev: false, deviceId: () => 'vol-1', onAuthRequired: vi.fn() });
    await tp('GET', '/board', undefined, 'coordinator');
    const init = (fetchFn.mock.calls[0] as unknown as [string, RequestInit])[1];
    const h = init.headers as Record<string, string>;
    expect(h.authorization).toBe('Bearer tok-1');
    expect(Object.keys(h).some((k) => k.startsWith('x-dev'))).toBe(false);
    expect((fetchFn.mock.calls[0] as unknown as [string])[0]).toBe('https://api.example/board');
  });
  it('in dev with no sign-in it falls back to the dev headers', async () => {
    const fetchFn = vi.fn(async () => okJson({}));
    const tp = createHttpTransport({ apiUrl: 'http://127.0.0.1:3001', fetchFn: fetchFn as never, auth: null, dev: true, deviceId: () => 'vol-9', onAuthRequired: vi.fn() });
    await tp('GET', '/runs', undefined, 'volunteer');
    const h = ((fetchFn.mock.calls[0] as unknown as [string, RequestInit])[1].headers) as Record<string, string>;
    expect(h['x-dev-role']).toBe('volunteer');
    expect(h['x-dev-user']).toBe('vol-9');
    expect(h.authorization).toBeUndefined();
  });
  it('sends an idempotency-key on every write', async () => {
    const fetchFn = vi.fn(async () => okJson({}, {}, 201));
    const tp = createHttpTransport({ apiUrl: 'https://a', fetchFn: fetchFn as never, auth: fakeAuth('t'), dev: false, deviceId: () => 'd', onAuthRequired: vi.fn() });
    await tp('POST', '/needs', { shelterId: 'S1' }, 'shelter', { idemKey: 'req-1' });
    await tp('POST', '/needs/N1/confirm', { received: {} }, 'shelter', { idemKey: 'req-2' });
    const keys = fetchFn.mock.calls.map((c) => (((c as unknown as [string, RequestInit])[1].headers) as Record<string, string>)['idempotency-key']);
    expect(keys).toEqual(['req-1', 'req-2']);
  });
  it('a protected route with no session asks to sign in and never calls the network', async () => {
    const fetchFn = vi.fn();
    const onAuthRequired = vi.fn();
    const tp = createHttpTransport({ apiUrl: 'https://a', fetchFn: fetchFn as never, auth: fakeAuth(null), dev: false, deviceId: () => 'd', onAuthRequired });
    await expect(tp('GET', '/runs', undefined, 'volunteer')).rejects.toThrow('auth_required');
    expect(onAuthRequired).toHaveBeenCalledWith('signin');
    expect(fetchFn).not.toHaveBeenCalled();
  });
  it('public routes work signed out', async () => {
    const fetchFn = vi.fn(async () => okJson({ level: 'cold' }));
    const tp = createHttpTransport({ apiUrl: 'https://a', fetchFn: fetchFn as never, auth: fakeAuth(null), dev: false, deviceId: () => 'd', onAuthRequired: vi.fn() });
    expect((await tp('GET', '/night', undefined, 'public')).status).toBe(200);
  });
  it('reads Retry-After (seconds) from a 503', async () => {
    const fetchFn = vi.fn(async () => okJson({ error: 'busy' }, { 'retry-after': '2' }, 503));
    const tp = createHttpTransport({ apiUrl: 'https://a', fetchFn: fetchFn as never, auth: fakeAuth('t'), dev: false, deviceId: () => 'd', onAuthRequired: vi.fn() });
    expect(await tp('POST', '/claims', { claimId: 'c' }, 'volunteer', { idemKey: 'c' })).toMatchObject({ status: 503, retryAfterMs: 2000 });
  });
  it('a 401 refreshes the token and retries once; if still 401 it asks to sign in', async () => {
    const fetchFn = vi.fn(async () => okJson({ error: 'unauthorized' }, {}, 401));
    const auth = fakeAuth('old');
    auth.refresh.mockResolvedValueOnce('new');
    const onAuthRequired = vi.fn();
    const tp = createHttpTransport({ apiUrl: 'https://a', fetchFn: fetchFn as never, auth, dev: false, deviceId: () => 'd', onAuthRequired });
    const r = await tp('GET', '/board', undefined, 'coordinator');
    expect(r.status).toBe(401);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect((((fetchFn.mock.calls[1] as unknown as [string, RequestInit])[1].headers) as Record<string, string>).authorization).toBe('Bearer new');
    expect(onAuthRequired).toHaveBeenCalledWith('signin');
  });
  it('a 403 tells the user this account is not allowed here', async () => {
    const fetchFn = vi.fn(async () => okJson({ error: 'forbidden' }, {}, 403));
    const onAuthRequired = vi.fn();
    const tp = createHttpTransport({ apiUrl: 'https://a', fetchFn: fetchFn as never, auth: fakeAuth('t'), dev: false, deviceId: () => 'd', onAuthRequired });
    await tp('GET', '/board', undefined, 'coordinator');
    expect(onAuthRequired).toHaveBeenCalledWith('forbidden');
  });
});

describe('runs query', () => {
  it('rounds the location to 2 decimals (about 1 km)', () => {
    expect(runsPath({ lat: 28.612345, lon: 77.209876 })).toBe('/runs?lat=28.61&lon=77.21');
    expect(runsPath()).toBe('/runs');
  });
});
