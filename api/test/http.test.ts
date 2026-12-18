import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import type { CollectionPoint, ColdNight, Shelter } from '../../core/src/types.js';
import { createHandler, createMemoryClusterStore, tokenForShelter, type Cluster, type Deps, type Log } from '../src/http.js';
import { createFakeRepo, type FakeRepo } from './fakes/fake-repo.js';

// ---------- fixtures ----------
const shelters: Shelter[] = [
  { id: 'S1', name: 'Shelter one', district: 'Central', purpose: 'general', capacity: 100, lat: 28.64, lon: 77.23, locationKnown: true },
  { id: 'S2', name: 'Shelter two', district: 'South', purpose: 'women', capacity: 50, lat: 28.57, lon: 77.21, locationKnown: true },
  { id: 'S3', name: 'Shelter three', district: 'East', purpose: 'general', capacity: 40, lat: null, lon: null, locationKnown: false },
];
const points: CollectionPoint[] = [
  { id: 'P1', name: 'Demo point 1', lat: 28.63, lon: 77.21 },
  { id: 'P2', name: 'Demo point 2', lat: 28.59, lon: 77.25 },
];
const clusters: Cluster[] = [
  { id: 'C1', landmark: 'AIIMS subway', lat: 28.5672, lon: 77.2100, approxCount: 40, simulated: true },
  { id: 'C2', landmark: 'AIIMS bus stop', lat: 28.5680, lon: 77.2105, approxCount: 15, simulated: true }, // ~100 m from C1
  { id: 'C3', landmark: 'Jama Masjid steps', lat: 28.6507, lon: 77.2334, approxCount: 60, simulated: true },
];
const night: ColdNight = { date: '2026-12-18', minTempC: 3, departureC: null, wet: false, level: 'cold_wave' };

// 18 Dec 2026, 21:00 IST
const NINE_PM_IST = new Date('2026-12-18T15:30:00.000Z');

let repo: FakeRepo;
let logs: Record<string, unknown>[];
let clock: Date;
let handle: (e: APIGatewayProxyEventV2) => Promise<APIGatewayProxyStructuredResultV2>;

const silentLog: () => Log = () => {
  const rec = (level: string) => (msg: string, extra?: Record<string, unknown>) => { logs.push({ level, msg, ...extra }); };
  return { info: rec('info'), warn: rec('warn'), error: rec('error') };
};

beforeEach(() => {
  process.env.DEV_AUTH = '1';
  repo = createFakeRepo(() => clock);
  logs = [];
  clock = NINE_PM_IST;
  const deps: Deps = {
    repo, shelters, points,
    clusters: createMemoryClusterStore(clusters),
    getNight: async () => night,
    now: () => clock,
    logger: silentLog(),
  };
  handle = createHandler(deps);
});
afterEach(() => { delete process.env.DEV_AUTH; });

// ---------- request helpers ----------
type Who = { role?: string; sub?: string; shelter?: string; point?: string };
function ev(method: string, path: string, opts: { who?: Who; body?: unknown; rawBody?: string; headers?: Record<string, string>; jwt?: Record<string, unknown> } = {}): APIGatewayProxyEventV2 {
  const [rawPath, rawQueryString = ''] = path.split('?');
  const headers: Record<string, string> = { 'content-type': 'application/json', ...opts.headers };
  if (opts.who?.role) headers['x-dev-role'] = opts.who.role;
  if (opts.who?.sub) headers['x-dev-sub'] = opts.who.sub;
  if (opts.who?.shelter) headers['x-dev-shelter'] = opts.who.shelter;
  if (opts.who?.point) headers['x-dev-point'] = opts.who.point;
  const qs = rawQueryString ? Object.fromEntries(new URLSearchParams(rawQueryString)) : undefined;
  return {
    version: '2.0', routeKey: '$default', rawPath, rawQueryString, headers,
    queryStringParameters: qs,
    body: opts.rawBody ?? (opts.body === undefined ? undefined : JSON.stringify(opts.body)),
    isBase64Encoded: false,
    requestContext: {
      accountId: 'local', apiId: 'local', domainName: 'localhost', domainPrefix: 'localhost',
      http: { method, path: rawPath, protocol: 'HTTP/1.1', sourceIp: '203.0.113.9', userAgent: 'test' },
      requestId: 'req-1', routeKey: '$default', stage: '$default', time: '', timeEpoch: 0,
      ...(opts.jwt ? { authorizer: { jwt: { claims: opts.jwt, scopes: [] } } } : {}),
    },
  } as APIGatewayProxyEventV2;
}
async function call(method: string, path: string, opts?: Parameters<typeof ev>[2]) {
  const res = await handle(ev(method, path, opts));
  return { status: res.statusCode!, body: res.body ? JSON.parse(res.body) : undefined, headers: res.headers };
}
const coordinator: Who = { role: 'coordinator', sub: 'coord-1' };
const volunteer: Who = { role: 'volunteer', sub: 'vol-1' };
const shelter1: Who = { role: 'shelter', sub: 'care-1', shelter: 'S1' };
const shelter2: Who = { role: 'shelter', sub: 'care-2', shelter: 'S2' };

const needBody = (shelterId: string, blankets: number) => ({
  shelterId, counts: { blanket: blankets }, flags: { womenChildren: false, elderly: false, wetNight: false }, peopleTonight: blankets,
});
async function seedNeed(shelterId = 'S1', blankets = 30) {
  const n = await repo.upsertNeed({ shelterId, remaining: { blanket: blankets }, requested: { blanket: blankets }, flags: { womenChildren: false, elderly: false, wetNight: false }, peopleTonight: blankets, source: 'app' });
  return n.id;
}

// ---------- the Task 4 required cases ----------
describe('auth and roles', () => {
  it('a volunteer calling GET /board gets 403', async () => {
    expect((await call('GET', '/board', { who: volunteer })).status).toBe(403);
  });
  it('an anonymous caller gets 401 on a protected route', async () => {
    expect((await call('GET', '/board')).status).toBe(401);
  });
  it('x-dev-role is ignored unless DEV_AUTH=1', async () => {
    delete process.env.DEV_AUTH;
    expect((await call('GET', '/board', { who: coordinator })).status).toBe(401);
  });
  it('reads Cognito groups from JWT claims (string form from API Gateway)', async () => {
    delete process.env.DEV_AUTH;
    const r = await call('GET', '/board', { jwt: { sub: 'abc', 'cognito:groups': '[coordinator volunteer]' } });
    expect(r.status).toBe(200);
  });
  it('a JWT with no known group is treated as anonymous', async () => {
    delete process.env.DEV_AUTH;
    expect((await call('GET', '/board', { jwt: { sub: 'abc', 'cognito:groups': '[admins]' } })).status).toBe(401);
  });
});

describe('routing and validation', () => {
  it('unknown routes return 404', async () => {
    expect((await call('GET', '/nope', { who: coordinator })).status).toBe(404);
    expect((await call('POST', '/claims/x/teleported', { who: volunteer })).status).toBe(404);
  });
  it('a known path with the wrong method returns 405', async () => {
    expect((await call('DELETE', '/board', { who: coordinator })).status).toBe(405);
  });
  it('invalid JSON returns 400', async () => {
    const r = await call('POST', '/claims', { who: volunteer, rawBody: '{"claimId": ' });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe('invalid_json');
  });
  it('bodies are validated with zod: bad item, negative qty, extra keys', async () => {
    const base = { claimId: 'c-1', pointId: 'P1', needId: 'n1', item: 'blanket', qty: 1 };
    expect((await call('POST', '/claims', { who: volunteer, body: { ...base, item: 'tent' } })).status).toBe(400);
    expect((await call('POST', '/claims', { who: volunteer, body: { ...base, qty: -3 } })).status).toBe(400);
    expect((await call('POST', '/claims', { who: volunteer, body: { ...base, qty: 1.5 } })).status).toBe(400);
    expect((await call('POST', '/claims', { who: volunteer, body: { ...base, volunteerId: 'someone-else' } })).status).toBe(400);
  });
  it('GET /runs validates lat/lon', async () => {
    expect((await call('GET', '/runs?lat=abc&lon=77.2', { who: volunteer })).status).toBe(400);
    expect((await call('GET', '/runs?lat=95&lon=77.2', { who: volunteer })).status).toBe(400);
  });
  it('GET /night is public', async () => {
    const r = await call('GET', '/night');
    expect(r.status).toBe(200);
    expect(r.body.level).toBe('cold_wave');
  });
});

describe('claims', () => {
  it('POST /claims with stock 0 returns 409 {reason:"stock"}', async () => {
    const needId = await seedNeed();
    await repo.putStock('P1', { blanket: 0 });
    const r = await call('POST', '/claims', { who: volunteer, body: { claimId: 'c-1', pointId: 'P1', needId, item: 'blanket', qty: 5 } });
    expect(r.status).toBe(409);
    expect(r.body).toMatchObject({ reason: 'stock' });
  });
  it('a claim succeeds once; a retry with the same claimId returns the same claim', async () => {
    const needId = await seedNeed();
    await repo.putStock('P1', { blanket: 10 });
    const body = { claimId: 'c-retry', pointId: 'P1', needId, item: 'blanket', qty: 4 };
    const a = await call('POST', '/claims', { who: volunteer, body });
    const b = await call('POST', '/claims', { who: volunteer, body });
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(b.body.claim.id).toBe(a.body.claim.id);
    expect(a.body.claim.volunteerId).toBe('vol-1');
    expect((await repo.getStock('P1'))!.available.blanket).toBe(6);
  });
  it('picked and delivered; another volunteer gets 403; unknown claim 404', async () => {
    const needId = await seedNeed();
    await repo.putStock('P1', { blanket: 10 });
    await call('POST', '/claims', { who: volunteer, body: { claimId: 'c-2', pointId: 'P1', needId, item: 'blanket', qty: 2 } });
    expect((await call('POST', '/claims/c-2/picked', { who: { role: 'volunteer', sub: 'vol-2' } })).status).toBe(403);
    expect((await call('POST', '/claims/c-2/picked', { who: volunteer })).body.claim.status).toBe('picked');
    expect((await call('POST', '/claims/c-2/delivered', { who: { role: 'volunteer', sub: 'vol-2' } })).status).toBe(403);
    expect((await call('POST', '/claims/c-2/delivered', { who: volunteer })).body.claim.status).toBe('delivered');
    expect((await call('POST', '/claims/missing/picked', { who: volunteer })).status).toBe(404);
  });
});

describe('needs', () => {
  it('a coordinator calling /needs/{id}/close without a reason gets 400', async () => {
    const needId = await seedNeed();
    expect((await call('POST', `/needs/${needId}/close`, { who: coordinator })).status).toBe(400);
    expect((await call('POST', `/needs/${needId}/close`, { who: coordinator, body: {} })).status).toBe(400);
    expect((await call('POST', `/needs/${needId}/close`, { who: coordinator, body: { reason: '  ' } })).status).toBe(400);
    const ok = await call('POST', `/needs/${needId}/close`, { who: coordinator, body: { reason: 'shelter closed for the night' } });
    expect(ok.status).toBe(200);
    expect(ok.body.need.status).toBe('closed');
  });
  it('a shelter can close its own need, but not another shelter\'s', async () => {
    const own = await seedNeed('S1');
    const other = await seedNeed('S2');
    expect((await call('POST', `/needs/${other}/close`, { who: shelter1 })).status).toBe(403);
    const r = await call('POST', `/needs/${own}/close`, { who: shelter1 });
    expect(r.status).toBe(200);
    expect(r.body.need.status).toBe('closed');
  });
  it('closing an unknown need is 404', async () => {
    expect((await call('POST', '/needs/nope/close', { who: shelter1 })).status).toBe(404);
  });
  it('a shelter posts a need for itself only', async () => {
    expect((await call('POST', '/needs', { who: shelter1, body: needBody('S2', 10) })).status).toBe(403);
    const r = await call('POST', '/needs', { who: shelter1, body: needBody('S1', 30) });
    expect(r.status).toBe(201);
    expect(r.body.need).toMatchObject({ shelterId: 'S1', remaining: { blanket: 30 }, requested: { blanket: 30 }, status: 'open', source: 'app' });
  });
  it('a shelter account with no shelterId cannot post', async () => {
    expect((await call('POST', '/needs', { who: { role: 'shelter', sub: 'x' }, body: needBody('S1', 3) })).status).toBe(403);
  });
  it('a coordinator posts for any known shelter; unknown shelter is 404', async () => {
    expect((await call('POST', '/needs', { who: coordinator, body: needBody('S2', 10) })).status).toBe(201);
    expect((await call('POST', '/needs', { who: coordinator, body: needBody('S999', 10) })).status).toBe(404);
  });
  it('"request for someone else" is tagged source token', async () => {
    const r = await call('POST', '/needs', { who: shelter1, body: { ...needBody('S1', 1), source: 'token' } });
    expect(r.body.need.source).toBe('token');
  });
  it('a need with no items is rejected', async () => {
    expect((await call('POST', '/needs', { who: shelter1, body: needBody('S1', 0) })).status).toBe(400);
  });
  it('updating a need of another shelter by id is 403', async () => {
    const other = await seedNeed('S2');
    expect((await call('POST', '/needs', { who: shelter1, body: { ...needBody('S1', 5), id: other } })).status).toBe(403);
  });
  it('the shelter confirms what it received', async () => {
    const needId = await seedNeed('S1');
    expect((await call('POST', `/needs/${needId}/confirm`, { who: shelter2, body: { received: { blanket: 3 } } })).status).toBe(403);
    const r = await call('POST', `/needs/${needId}/confirm`, { who: shelter1, body: { received: { blanket: 3 } } });
    expect(r.status).toBe(200);
    expect(r.body.need.received).toEqual({ blanket: 3 });
  });
});

describe('stock', () => {
  it('a point sets its own stock only; a coordinator sets any', async () => {
    const point = { role: 'point', sub: 'pt', point: 'P1' };
    expect((await call('POST', '/stock/P2', { who: point, body: { counts: { blanket: 5 } } })).status).toBe(403);
    expect((await call('POST', '/stock/P1', { who: point, body: { counts: { blanket: 5 } } })).status).toBe(200);
    expect((await call('POST', '/stock/P2', { who: coordinator, body: { counts: { socks: 9 } } })).status).toBe(200);
    expect((await call('POST', '/stock/P9', { who: coordinator, body: { counts: { socks: 9 } } })).status).toBe(404);
    expect((await call('POST', '/stock/P1', { who: volunteer, body: { counts: { blanket: 5 } } })).status).toBe(403);
    expect((await repo.getStock('P1'))!.available).toEqual({ blanket: 5 });
  });
});

describe('runs and board', () => {
  it('GET /runs returns ranked runs and skips shelters with unknown location', async () => {
    await seedNeed('S1', 30);
    await seedNeed('S3', 30);
    await repo.putStock('P1', { blanket: 50 });
    const r = await call('GET', '/runs?lat=28.6&lon=77.2', { who: volunteer });
    expect(r.status).toBe(200);
    expect(r.body.runs).toHaveLength(1);
    expect(r.body.runs[0]).toMatchObject({ shelterId: 'S1', pointId: 'P1', item: 'blanket', qty: 30 });
  });
  it('GET /board returns night, needs, stock, runs, activeClaims and outcome metrics', async () => {
    const needId = await seedNeed('S1', 30);
    await repo.putStock('P1', { blanket: 50 });
    await call('POST', '/claims', { who: volunteer, body: { claimId: 'c-b', pointId: 'P1', needId, item: 'blanket', qty: 10 } });
    const r = await call('GET', '/board', { who: coordinator });
    expect(r.status).toBe(200);
    expect(r.body.night.level).toBe('cold_wave');
    expect(r.body.needs[0]).toMatchObject({ id: needId, shelterName: 'Shelter one' });
    expect(r.body.needs[0].priority).toBeGreaterThan(0);
    expect(r.body.stock).toHaveLength(1);
    expect(r.body.runs.length).toBeGreaterThan(0);
    expect(r.body.activeClaims.map((c: { id: string }) => c.id)).toEqual(['c-b']);
    expect(r.body.metrics).toMatchObject({ clustersCoveredBefore11pm: 0, needsMetWithin24h: { met: 0, total: 1 } });
  });
  it('needsMetWithin24h counts a need fully delivered within 24 h', async () => {
    const needId = await seedNeed('S1', 5);
    await repo.putStock('P1', { blanket: 50 });
    await call('POST', '/claims', { who: volunteer, body: { claimId: 'c-m', pointId: 'P1', needId, item: 'blanket', qty: 5 } });
    await call('POST', '/claims/c-m/delivered', { who: volunteer });
    await seedNeed('S2', 5);
    const r = await call('GET', '/board', { who: coordinator });
    expect(r.body.metrics.needsMetWithin24h).toEqual({ met: 1, total: 2 });
    expect(r.body.activeClaims).toEqual([]);
  });
});

describe('street clusters and coverage (DESIGN 9b)', () => {
  const cover = (id: string, body: unknown, who: Who = volunteer) => call('POST', `/clusters/${id}/coverage`, { who, body });

  it('GET /clusters lists landmarks with head count and load = N + 10%', async () => {
    const r = await call('GET', '/clusters', { who: volunteer });
    expect(r.status).toBe(200);
    const c1 = r.body.clusters.find((c: { id: string }) => c.id === 'C1');
    expect(c1).toMatchObject({ landmark: 'AIIMS subway', approxCount: 40, load: 44, simulated: true, coveredTonight: null, nearbyCoveredTonight: false });
  });
  it('shelters and anonymous callers cannot see clusters', async () => {
    expect((await call('GET', '/clusters', { who: shelter1 })).status).toBe(403);
    expect((await call('GET', '/clusters')).status).toBe(401);
  });
  it('logs coverage and warns when a spot within 200 m was already covered tonight', async () => {
    const first = await cover('C1', { items: { blanket: 30 }, asleep: 12, wokeForTheft: false });
    expect(first.status).toBe(201);
    expect(first.body.coverage).toMatchObject({ clusterId: 'C1', items: { blanket: 30 }, asleep: 12, wokeForTheft: false, night: '2026-12-18' });
    expect(first.body.alreadyCovered).toBe(false);

    const second = await cover('C2', { items: { blanket: 5 }, asleep: 0, wokeForTheft: true });
    expect(second.status).toBe(201);
    expect(second.body.alreadyCovered).toBe(true);
    expect(second.body.nearby[0]).toMatchObject({ clusterId: 'C1' });

    const list = await call('GET', '/clusters', { who: volunteer });
    const byId = Object.fromEntries(list.body.clusters.map((c: { id: string }) => [c.id, c]));
    expect(byId.C1.coveredTonight).toMatchObject({ items: { blanket: 30 }, asleep: 12, drops: 1 });
    expect(byId.C1.nearbyCoveredTonight).toBe(true);
    expect(byId.C3.nearbyCoveredTonight).toBe(false);
  });
  it('quiet mode: "+1 covered (asleep)" is just items + asleep, no photo or name accepted', async () => {
    expect((await cover('C3', { items: { blanket: 1 }, asleep: 1, wokeForTheft: false })).status).toBe(201);
    expect((await cover('C3', { items: { blanket: 1 }, asleep: 1, wokeForTheft: false, name: 'Ramesh' })).status).toBe(400);
    expect((await cover('C3', { items: { blanket: 1 }, asleep: 1, wokeForTheft: false, photo: 'data:' })).status).toBe(400);
  });
  it('validates coverage bodies and unknown clusters', async () => {
    expect((await cover('C3', { items: {}, asleep: 0, wokeForTheft: false })).status).toBe(400);
    expect((await cover('C3', { items: { blanket: 2 }, asleep: -1, wokeForTheft: false })).status).toBe(400);
    expect((await cover('C3', { items: { blanket: 2 }, asleep: 0 })).status).toBe(400);
    expect((await cover('C9', { items: { blanket: 2 }, asleep: 0, wokeForTheft: false })).status).toBe(404);
  });
  it('a retried coverage with the same coverageId is logged once', async () => {
    const body = { coverageId: 'cov-1', items: { blanket: 3 }, asleep: 3, wokeForTheft: false };
    await cover('C3', body);
    await cover('C3', body);
    const list = await call('GET', '/clusters', { who: volunteer });
    expect(list.body.clusters.find((c: { id: string }) => c.id === 'C3').coveredTonight.items).toEqual({ blanket: 3 });
  });
  it('board metric: clusters covered before 11 PM (IST) tonight', async () => {
    await cover('C1', { items: { blanket: 30 }, asleep: 0, wokeForTheft: false }); // 21:00 IST
    clock = new Date('2026-12-18T18:00:00.000Z'); // 23:30 IST
    await cover('C3', { items: { blanket: 30 }, asleep: 0, wokeForTheft: false });
    clock = new Date('2026-12-18T20:30:00.000Z'); // 02:00 IST next day, still the same night
    await cover('C2', { items: { blanket: 1 }, asleep: 0, wokeForTheft: false });
    const r = await call('GET', '/board', { who: coordinator });
    expect(r.body.metrics.clustersCoveredBefore11pm).toBe(1);
    expect(r.body.metrics.clustersCoveredTonight).toBe(3);
    expect(r.body.metrics.coldWaveNight).toBe(true);
  });
});

describe('tokens', () => {
  it('GET /tokens/{code} is public and resolves to the shelter and its open need', async () => {
    const needId = await seedNeed('S2');
    const code = tokenForShelter('S2');
    expect(code).toMatch(/^BR-[A-Z0-9]{3,6}$/);
    const r = await call('GET', `/tokens/${code}`);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ kind: 'shelter', shelterId: 'S2', path: '/shelter/S2', openNeedId: needId });
    expect(r.body.shelter.name).toBe('Shelter two');
    expect((await call('GET', `/tokens/${code.toLowerCase()}`)).status).toBe(200);
  });
  it('unknown or malformed tokens are 404 / 400', async () => {
    expect((await call('GET', '/tokens/BR-ZZZZZZ')).status).toBe(404);
    expect((await call('GET', '/tokens/hello%20world')).status).toBe(400);
  });
});

describe('logging', () => {
  it('logs no body, headers, IP or user id', async () => {
    const needId = await seedNeed();
    await repo.putStock('P1', { blanket: 1 });
    await call('POST', '/claims', { who: volunteer, body: { claimId: 'c-log', pointId: 'P1', needId, item: 'blanket', qty: 1 } });
    await call('POST', '/claims', { who: volunteer, rawBody: '{bad' });
    const text = JSON.stringify(logs);
    expect(logs.length).toBeGreaterThan(0);
    expect(text).toContain('/claims');
    for (const secret of ['203.0.113.9', 'vol-1', 'x-dev', 'c-log', '{bad']) expect(text).not.toContain(secret);
  });
  it('unexpected errors return 500 without leaking the message', async () => {
    repo.listOpenNeeds = async () => { throw new Error('db exploded at host 10.0.0.1'); };
    const r = await call('GET', '/board', { who: coordinator });
    expect(r.status).toBe(500);
    expect(JSON.stringify(r.body)).not.toContain('10.0.0.1');
  });
});

describe('token codes on the real DUSIB data', () => {
  it('every shelter gets a distinct code', async () => {
    const { default: real } = await import('../../data/shelters.json', { with: { type: 'json' } });
    const codes = (real as Shelter[]).map((s) => tokenForShelter(s.id));
    expect(new Set(codes).size).toBe(codes.length);
  });
});
