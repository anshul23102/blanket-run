// Wave 1A (security and scale): HTTP-level behaviour, on the in-memory repo.
import { gunzipSync } from 'node:zlib';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import type { CollectionPoint, ColdNight, Shelter } from '../../core/src/types.js';
import { createHandler, createMemoryClusterStore, type Deps } from '../src/http.js';
import { devAuthEnabled } from '../src/auth.js';
import { tokenForShelter, createMemoryTokenStore, tokenKey, type TokenStore } from '../src/tokens.js';
import { createFakeRepo, type FakeRepo } from './fakes/fake-repo.js';

const shelters: Shelter[] = [
  { id: 'S1', name: 'Shelter one', district: 'Central', purpose: 'general', capacity: 100, lat: 28.64, lon: 77.23, locationKnown: true },
  { id: 'S2', name: 'Shelter two', district: 'South', purpose: 'women', capacity: 50, lat: 28.57, lon: 77.21, locationKnown: true },
];
const points: CollectionPoint[] = [
  { id: 'P1', name: 'Demo point 1', lat: 28.63, lon: 77.21 },
  { id: 'P2', name: 'Demo point 2', lat: 28.59, lon: 77.25 },
];
const night: ColdNight = { date: '2026-12-18', minTempC: 3, departureC: null, wet: false, level: 'cold_wave' };
const NINE_PM_IST = new Date('2026-12-18T15:30:00.000Z');

let repo: FakeRepo;
let clock: Date;
let tokens: TokenStore;
let handle: (e: APIGatewayProxyEventV2) => Promise<APIGatewayProxyStructuredResultV2>;
let deps: Deps;

const quiet = { info() {}, warn() {}, error() {} };

function make(extra: Partial<Deps> = {}) {
  deps = {
    repo, shelters, points, clusters: createMemoryClusterStore([]), getNight: async () => night,
    now: () => clock, logger: quiet, tokens, ...extra,
  };
  handle = createHandler(deps);
}

beforeEach(() => {
  process.env.DEV_AUTH = '1';
  process.env.TOKEN_KEY = 'test-key-one';
  clock = NINE_PM_IST;
  repo = createFakeRepo(() => clock);
  tokens = createMemoryTokenStore();
  make();
});
afterEach(() => { delete process.env.DEV_AUTH; delete process.env.TOKEN_KEY; delete process.env.AWS_LAMBDA_FUNCTION_NAME; });

type Who = { role: string; sub?: string; shelter?: string; point?: string };
function ev(method: string, path: string, opts: { who?: Who; body?: unknown; headers?: Record<string, string> } = {}): APIGatewayProxyEventV2 {
  const [rawPath, rawQueryString = ''] = path.split('?');
  const headers: Record<string, string> = { 'content-type': 'application/json', ...opts.headers };
  if (opts.who) {
    headers['x-dev-role'] = opts.who.role;
    if (opts.who.sub) headers['x-dev-sub'] = opts.who.sub;
    if (opts.who.shelter) headers['x-dev-shelter'] = opts.who.shelter;
    if (opts.who.point) headers['x-dev-point'] = opts.who.point;
  }
  return {
    version: '2.0', routeKey: '$default', rawPath, rawQueryString, headers,
    queryStringParameters: rawQueryString ? Object.fromEntries(new URLSearchParams(rawQueryString)) : undefined,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body), isBase64Encoded: false,
    requestContext: { accountId: 'l', apiId: 'l', domainName: 'l', domainPrefix: 'l', http: { method, path: rawPath, protocol: 'HTTP/1.1', sourceIp: '1.1.1.1', userAgent: 't' }, requestId: 'r', routeKey: '$default', stage: '$default', time: '', timeEpoch: 0 },
  } as APIGatewayProxyEventV2;
}
async function call(method: string, path: string, opts?: Parameters<typeof ev>[2]) {
  const res = await handle(ev(method, path, opts));
  return { status: res.statusCode!, res, body: res.body && !res.isBase64Encoded ? JSON.parse(res.body) : undefined, headers: (res.headers ?? {}) as Record<string, string> };
}
const coordinator: Who = { role: 'coordinator', sub: 'coord-1' };
const vol = (n = 1): Who => ({ role: 'volunteer', sub: `vol-${n}` });
const shelter1: Who = { role: 'shelter', sub: 'care-1', shelter: 'S1' };
const flags = { womenChildren: false, elderly: false, wetNight: false };
async function seedNeed(shelterId = 'S1', blankets = 30) {
  return (await repo.upsertNeed({ shelterId, remaining: { blanket: blankets }, requested: { blanket: blankets }, flags, peopleTonight: blankets, source: 'app' })).id;
}

describe('dev auth is impossible inside Lambda', () => {
  it('devAuthEnabled is false when AWS_LAMBDA_FUNCTION_NAME is set, even with DEV_AUTH=1', () => {
    expect(devAuthEnabled()).toBe(true);
    process.env.AWS_LAMBDA_FUNCTION_NAME = 'http';
    expect(devAuthEnabled()).toBe(false);
  });
  it('x-dev-role gets 401 in Lambda', async () => {
    process.env.AWS_LAMBDA_FUNCTION_NAME = 'http';
    expect((await call('GET', '/board', { who: coordinator })).status).toBe(401);
  });
});

describe('token cards', () => {
  it('are 6 characters, keyed, and differ with the key', () => {
    const a = tokenForShelter('S1');
    expect(a).toMatch(/^BR-[A-Z2-9]{6}$/);
    process.env.TOKEN_KEY = 'test-key-two';
    expect(tokenForShelter('S1')).not.toBe(a);
    expect(tokenForShelter('S1', 'test-key-one')).toBe(a);
  });
  it('need a key inside Lambda (no dev default)', () => {
    delete process.env.TOKEN_KEY;
    process.env.AWS_LAMBDA_FUNCTION_NAME = 'http';
    expect(() => tokenKey()).toThrow();
  });
  it('GET /tokens/{code} resolves, and a revoked code is 404', async () => {
    const code = tokenForShelter('S2');
    expect((await call('GET', `/tokens/${code}`)).status).toBe(200);
    await tokens.revoke(code);
    expect((await call('GET', `/tokens/${code}`)).status).toBe(404);
  });
  it('the old 4-character form is rejected', async () => {
    expect((await call('GET', '/tokens/BR-4K7Q')).status).toBe(400);
  });
  it('GET /tokens lists every shelter code for a coordinator only', async () => {
    const r = await call('GET', '/tokens', { who: coordinator });
    expect(r.status).toBe(200);
    expect(r.body.tokens).toEqual([
      { shelterId: 'S1', code: tokenForShelter('S1') },
      { shelterId: 'S2', code: tokenForShelter('S2') },
    ]);
    expect((await call('GET', '/tokens', { who: vol() })).status).toBe(403);
  });
});

describe('gzip', () => {
  it('compresses large JSON when the client accepts gzip', async () => {
    await repo.putStock('P1', { blanket: 500 });
    for (let i = 0; i < 12; i++) await seedNeed('S1', 10 + i);
    const r = await call('GET', '/runs', { who: vol(), headers: { 'accept-encoding': 'gzip, br' } });
    expect(r.headers['content-encoding']).toBe('gzip');
    expect(r.res.isBase64Encoded).toBe(true);
    const json = JSON.parse(gunzipSync(Buffer.from(r.res.body!, 'base64')).toString());
    expect(json.runs).toBeDefined();
  });
  it('leaves the body alone without accept-encoding', async () => {
    const r = await call('GET', '/night');
    expect(r.headers['content-encoding']).toBeUndefined();
  });
});

describe('ETag / 304 and the in-container cache', () => {
  it('GET /runs and /board return an ETag, and a matching If-None-Match gets 304', async () => {
    await seedNeed();
    await repo.putStock('P1', { blanket: 10 });
    for (const [path, who] of [['/runs', vol()], ['/board', coordinator]] as const) {
      const a = await call('GET', path, { who });
      expect(a.status).toBe(200);
      const etag = a.headers.etag!;
      expect(etag).toBeTruthy();
      const b = await call('GET', path, { who, headers: { 'if-none-match': etag } });
      expect(b.status).toBe(304);
      expect(b.res.body ?? '').toBe('');
      expect((await call('GET', path, { who, headers: { 'if-none-match': 'W/"nope"' } })).status).toBe(200);
    }
  });
  it('caches open needs and stock for cacheMs, and drops the cache on a write', async () => {
    make({ cacheMs: 4000 });
    let reads = 0;
    const orig = repo.listOpenNeeds.bind(repo);
    repo.listOpenNeeds = async () => { reads++; return orig(); };
    await seedNeed();
    await call('GET', '/runs', { who: vol() });
    await call('GET', '/runs', { who: vol(2) });
    expect(reads).toBe(1);
    clock = new Date(clock.getTime() + 5000);
    await call('GET', '/runs', { who: vol() });
    expect(reads).toBe(2);
    await call('POST', '/stock/P1', { who: coordinator, body: { counts: { blanket: 3 } } });
    await call('GET', '/runs', { who: vol() });
    expect(reads).toBe(3);
  });
});

describe('idempotency-key on writes', () => {
  const body = { shelterId: 'S1', counts: { blanket: 10 }, flags, peopleTonight: 10 };
  it('POST /needs without an id uses the key as the need id: a retry creates no second need', async () => {
    const a = await call('POST', '/needs', { who: shelter1, body, headers: { 'idempotency-key': 'req-aaa' } });
    const b = await call('POST', '/needs', { who: shelter1, body, headers: { 'idempotency-key': 'req-aaa' } });
    expect(a.body.need.id).toBe('req-aaa');
    expect(b.body.need.id).toBe('req-aaa');
    expect(repo.needs.size).toBe(1);
  });
  it('a key that is not a valid id is a 400', async () => {
    expect((await call('POST', '/needs', { who: shelter1, body, headers: { 'idempotency-key': 'bad key!' } })).status).toBe(400);
  });
  it('POST /needs/{id}/confirm with the same key counts received once', async () => {
    const id = await seedNeed();
    const send = () => call('POST', `/needs/${id}/confirm`, { who: shelter1, body: { received: { blanket: 5 } }, headers: { 'idempotency-key': 'conf-1' } });
    expect((await send()).status).toBe(200);
    expect((await send()).status).toBe(200);
    expect(repo.needs.get(id)!.received.blanket).toBe(5);
    await call('POST', `/needs/${id}/confirm`, { who: shelter1, body: { received: { blanket: 2 } }, headers: { 'idempotency-key': 'conf-2' } });
    expect(repo.needs.get(id)!.received.blanket).toBe(7);
  });
});

describe('claim limits and the time budget', () => {
  const claimBody = (needId: string, claimId: string, qty = 1) => ({ claimId, pointId: 'P1', needId, item: 'blanket', qty });
  it('qty above 50 is a 400', async () => {
    const id = await seedNeed('S1', 500);
    await repo.putStock('P1', { blanket: 500 });
    expect((await call('POST', '/claims', { who: vol(), body: claimBody(id, 'c1', 51) })).status).toBe(400);
    expect((await call('POST', '/claims', { who: vol(), body: claimBody(id, 'c2', 50) })).status).toBe(201);
  });
  it('a volunteer holds at most 3 active claims; delivering frees a slot', async () => {
    const id = await seedNeed('S1', 100);
    await repo.putStock('P1', { blanket: 100 });
    for (const c of ['c1', 'c2', 'c3']) expect((await call('POST', '/claims', { who: vol(), body: claimBody(id, c) })).status).toBe(201);
    const r = await call('POST', '/claims', { who: vol(), body: claimBody(id, 'c4') });
    expect(r.status).toBe(409);
    expect(r.body.reason).toBe('too_many_active');
    expect((await call('POST', '/claims', { who: vol(2), body: claimBody(id, 'c5') })).status).toBe(201);
    await call('POST', '/claims/c1/delivered', { who: vol(), body: {} });
    expect((await call('POST', '/claims', { who: vol(), body: claimBody(id, 'c6') })).status).toBe(201);
  });
  it('a Retryable repo error is 503 with Retry-After', async () => {
    const id = await seedNeed();
    repo.claim = async () => { const e = new Error('busy'); e.name = 'Retryable'; throw e; };
    const r = await call('POST', '/claims', { who: vol(), body: claimBody(id, 'cx') });
    expect(r.status).toBe(503);
    expect(r.headers['retry-after']).toBe('1');
    expect(r.body.error).toBe('busy');
  });
});

describe('shelter request caps', () => {
  const post = (counts: Record<string, number>, people: number) =>
    call('POST', '/needs', { who: shelter1, body: { shelterId: 'S1', counts, flags, peopleTonight: people } }); // capacity 100
  it('normal requests are not flagged', async () => {
    const r = await post({ blanket: 200 }, 150);
    expect(r.status).toBe(201);
    expect(r.body.need.needsReview).toBeFalsy();
  });
  it('more than 2x capacity per item, or 1.5x people, is flagged for review', async () => {
    expect((await post({ blanket: 201 }, 10)).body.need.needsReview).toBe(true);
    expect((await post({ blanket: 10 }, 151)).body.need.needsReview).toBe(true);
  });
  it('a flagged need is on the board but not ranked for volunteers until a coordinator approves', async () => {
    await repo.putStock('P1', { blanket: 500 });
    const id = (await post({ blanket: 300 }, 10)).body.need.id;
    const board = await call('GET', '/board', { who: coordinator });
    expect(board.body.needs.find((n: { id: string }) => n.id === id).needsReview).toBe(true);
    expect((await call('GET', '/runs', { who: vol() })).body.runs).toHaveLength(0);
    expect((await call('POST', `/needs/${id}/approve`, { who: shelter1, body: {} })).status).toBe(403);
    expect((await call('POST', `/needs/${id}/approve`, { who: coordinator, body: {} })).status).toBe(200);
    expect((await call('GET', '/runs', { who: vol() })).body.runs.length).toBeGreaterThan(0);
  });
});

describe('routes the web app polls', () => {
  it('GET /claims/mine lists only my claims', async () => {
    const id = await seedNeed('S1', 50);
    await repo.putStock('P1', { blanket: 50 });
    await call('POST', '/claims', { who: vol(1), body: { claimId: 'm1', pointId: 'P1', needId: id, item: 'blanket', qty: 2 } });
    await call('POST', '/claims', { who: vol(2), body: { claimId: 'm2', pointId: 'P1', needId: id, item: 'blanket', qty: 2 } });
    const r = await call('GET', '/claims/mine', { who: vol(1) });
    expect(r.status).toBe(200);
    expect(r.body.claims.map((c: { id: string }) => c.id)).toEqual(['m1']);
    expect((await call('GET', '/claims/mine', { who: coordinator })).status).toBe(403);
  });
  it('GET /vol/{id}/events is the volunteer own and returns redirects after ?since', async () => {
    const id = await seedNeed('S1', 50);
    await seedNeed('S2', 20);
    await repo.putStock('P1', { blanket: 50 });
    await call('POST', '/claims', { who: vol(1), body: { claimId: 'e1', pointId: 'P1', needId: id, item: 'blanket', qty: 4 } });
    repo.claims.get('e1')!.status = 'held';
    (repo.claims.get('e1') as unknown as { redirectedAt: string }).redirectedAt = '2026-12-18T16:00:00.000Z';
    const r = await call('GET', '/vol/vol-1/events?since=2026-12-18T15:45:00.000Z', { who: vol(1) });
    expect(r.status).toBe(200);
    expect(r.body.events).toHaveLength(1);
    expect(r.body.events[0]).toMatchObject({ type: 'redirect', claimId: 'e1', at: '2026-12-18T16:00:00.000Z' });
    expect((await call('GET', '/vol/vol-1/events?since=2026-12-18T17:00:00.000Z', { who: vol(1) })).body.events).toHaveLength(0);
    expect((await call('GET', '/vol/vol-1/events', { who: vol(2) })).status).toBe(403);
  });
  it('GET /shelters/{id}/view is the owner shelter need plus incoming claims', async () => {
    const id = await seedNeed('S1', 50);
    await repo.putStock('P1', { blanket: 50 });
    await call('POST', '/claims', { who: vol(1), body: { claimId: 'v1', pointId: 'P1', needId: id, item: 'blanket', qty: 4 } });
    const r = await call('GET', '/shelters/S1/view', { who: shelter1 });
    expect(r.status).toBe(200);
    expect(r.body.need.id).toBe(id);
    expect(r.body.incoming.map((c: { id: string }) => c.id)).toEqual(['v1']);
    expect(r.body.incoming[0].volunteerId).toBeUndefined();
    expect((await call('GET', '/shelters/S2/view', { who: shelter1 })).status).toBe(403);
    expect((await call('GET', '/shelters/S1/view', { who: coordinator })).status).toBe(200);
    expect((await call('GET', '/shelters/S3/view', { who: coordinator })).status).toBe(404);
  });
  it('GET /coverage returns tonight coverage for volunteers and coordinators', async () => {
    const clusters = [{ id: 'C1', landmark: 'AIIMS', lat: 28.56, lon: 77.2, approxCount: 10, simulated: true }];
    make({ clusters: createMemoryClusterStore(clusters) });
    await call('POST', '/clusters/C1/coverage', { who: vol(), body: { items: { blanket: 3 }, asleep: 4, wokeForTheft: false } });
    const r = await call('GET', '/coverage', { who: vol() });
    expect(r.status).toBe(200);
    expect(r.body.coverage).toHaveLength(1);
    expect(r.body.coverage[0]).toMatchObject({ clusterId: 'C1', asleep: 4 });
    expect((await call('GET', '/coverage', { who: shelter1 })).status).toBe(403);
  });
});

describe('POST /needs edit (phase 3)', () => {
  it('an item dropped from the edited list goes to 0 remaining instead of staying open', async () => {
    const created = await call('POST', '/needs', { who: shelter1, body: { shelterId: 'S1', counts: { blanket: 10, socks: 6 }, flags, peopleTonight: 20 } });
    expect(created.status).toBe(201);
    const id = created.body.need.id as string;
    const edited = await call('POST', '/needs', { who: shelter1, body: { id, shelterId: 'S1', counts: { blanket: 4 }, flags, peopleTonight: 20 } });
    expect(edited.status).toBe(201);
    const now = await repo.getNeed(id);
    expect(now!.remaining).toMatchObject({ blanket: 4, socks: 0 });
  });
});
