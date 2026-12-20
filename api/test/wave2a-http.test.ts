// Wave 2A item 1: board outcomes/coverage/dataQuality, feeds/current, DELETE /me, sightings,
// cluster kind + sensitive blur, rescue vans. In-memory repo and stores.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import type { Cluster, CollectionPoint, ColdNight, Shelter } from '../../core/src/types.js';
import { createHandler, createMemoryClusterStore, type Deps } from '../src/http.js';
import { createMemoryTokenStore } from '../src/tokens.js';
import { createMemoryFeedReader } from '../src/feeds/reader.js';
import type { SachetAlert } from '../src/feeds/types.js';
import { createFakeRepo, type FakeRepo } from './fakes/fake-repo.js';

const shelters: Shelter[] = [
  { id: 'S1', name: 'Shelter one', district: 'Central', purpose: 'general', capacity: 100, lat: 28.64, lon: 77.23, locationKnown: true },
];
const points: CollectionPoint[] = [{ id: 'P1', name: 'Point 1', lat: 28.63, lon: 77.21 }];
const night: ColdNight = { date: '2026-12-18', minTempC: 3, departureC: null, wet: false, level: 'cold_wave' };
const NINE_PM_IST = new Date('2026-12-18T15:30:00.000Z');
const quiet = { info() {}, warn() {}, error() {} };

const clusters: Cluster[] = [
  { id: 'K1', landmark: 'AIIMS subway', lat: 28.5675, lon: 77.2088, approxCount: 40, simulated: true, kind: 'hospital' },
  { id: 'K2', landmark: 'Women and children spot', lat: 28.629234, lon: 77.213561, approxCount: 12, simulated: true, sensitive: true },
  { id: 'K3', landmark: 'Jama Masjid steps', lat: 28.6507, lon: 77.2334, approxCount: 60, simulated: true },
];
const alert: SachetAlert = {
  id: 'A1', sender: 'IMD', sent: '2026-12-18T10:00:00Z', event: 'Cold Wave', severity: 'Moderate', urgency: 'Expected',
  expiresAt: '2026-12-19T10:00:00Z', districts: ['New Delhi'], headline: { en: 'Cold wave' }, sourceUrl: 'https://sachet.ndma.gov.in/x.xml',
};

let repo: FakeRepo;
let clock: Date;
let deps: Deps;
let handle: (e: APIGatewayProxyEventV2) => Promise<APIGatewayProxyStructuredResultV2>;

function make(extra: Partial<Deps> = {}) {
  deps = {
    repo, shelters, points, clusters: createMemoryClusterStore(clusters), getNight: async () => night,
    now: () => clock, logger: quiet, tokens: createMemoryTokenStore(),
    rescueVans: { vans: [{ id: 'V01', verified: false }] }, ...extra,
  };
  handle = createHandler(deps);
}
beforeEach(() => {
  process.env.DEV_AUTH = '1';
  process.env.TOKEN_KEY = 'k';
  clock = NINE_PM_IST;
  repo = createFakeRepo(() => clock);
  make();
});
afterEach(() => { delete process.env.DEV_AUTH; delete process.env.TOKEN_KEY; });

type Who = { role: string; sub?: string; shelter?: string };
function ev(method: string, path: string, opts: { who?: Who; body?: unknown; headers?: Record<string, string> } = {}): APIGatewayProxyEventV2 {
  const [rawPath, rawQueryString = ''] = path.split('?');
  const headers: Record<string, string> = { 'content-type': 'application/json', ...opts.headers };
  if (opts.who) {
    headers['x-dev-role'] = opts.who.role;
    if (opts.who.sub) headers['x-dev-sub'] = opts.who.sub;
    if (opts.who.shelter) headers['x-dev-shelter'] = opts.who.shelter;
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
  return { status: res.statusCode!, body: res.body ? JSON.parse(res.body) : undefined };
}
const coordinator: Who = { role: 'coordinator', sub: 'coord-1' };
const vol = (n = 1): Who => ({ role: 'volunteer', sub: `vol-${n}` });
const shelter1: Who = { role: 'shelter', sub: 'care-1', shelter: 'S1' };
const flags = { womenChildren: false, elderly: false, wetNight: false };

describe('GET /board outcomes', () => {
  it('returns outcomes with the agreed keys and keeps metrics as an alias', async () => {
    await call('POST', '/clusters/K1/coverage', { who: vol(), body: { items: { blanket: 4 }, asleep: 6, wokeForTheft: false } });
    const { status, body } = await call('GET', '/board', { who: coordinator });
    expect(status).toBe(200);
    expect(body.outcomes).toEqual({
      clustersCoveredBefore11: 1, clustersTotal: 3, needsMetWithin24h: { met: 0, total: 0 }, coldWaveNight: true,
    });
    expect(body.metrics.clustersCoveredBefore11pm).toBe(1);
    expect(body.metrics.needsMetWithin24h).toEqual({ met: 0, total: 0 });
  });

  it('returns coverage in the web Coverage shape', async () => {
    await call('POST', '/clusters/K1/coverage', { who: vol(), body: { items: { blanket: 4, socks: 2 }, asleep: 6, wokeForTheft: true } });
    const { body } = await call('GET', '/board', { who: coordinator });
    expect(body.coverage).toHaveLength(1);
    const c = body.coverage[0];
    expect(c).toMatchObject({ spotId: 'K1', lat: 28.5675, lon: 77.2088, items: 6, asleep: 6, woke: 1 });
    expect(typeof c.id).toBe('string');
    expect(typeof c.at).toBe('string');
    expect(c.by).not.toContain('vol-1'); // opaque, not the user's sub
  });

  it('has dataQuality null/null with no occupancy feed', async () => {
    const { body } = await call('GET', '/board', { who: coordinator });
    expect(body.dataQuality).toEqual({ officialAsOf: null, shelterReporting: null });
  });

  it('dataQuality carries the DUSIB as-of and reporting counts', async () => {
    make({ feeds: createMemoryFeedReader({ alerts: [], occupancy: { asOf: '2026-12-18T09:00:00+05:30', reporting: 254, total: 383, byShelter: {} }, air: null }) });
    const { body } = await call('GET', '/board', { who: coordinator });
    expect(body.dataQuality).toEqual({ officialAsOf: '2026-12-18T09:00:00+05:30', shelterReporting: { reporting: 254, total: 383 } });
  });
});

describe('GET /feeds/current', () => {
  it('is empty when no feed reader is wired', async () => {
    const { status, body } = await call('GET', '/feeds/current', { who: vol() });
    expect(status).toBe(200);
    expect(body).toEqual({ alerts: [], occupancy: null, air: null });
  });
  it('serves alerts, occupancy and air to any signed-in role, and hides expired alerts', async () => {
    const expired = { ...alert, id: 'A0', expiresAt: '2026-12-18T00:00:00Z' };
    make({ feeds: createMemoryFeedReader({
      alerts: [alert, expired],
      occupancy: { asOf: 'x', reporting: 1, total: 2, byShelter: { '001': { capacity: 60, dayCount: 10, nightCount: 37 }, '002': null } },
      air: { aqi: 312, asOf: '2026-12-18T20:00' },
    }) });
    for (const who of [vol(), shelter1, coordinator]) {
      const { status, body } = await call('GET', '/feeds/current', { who });
      expect(status).toBe(200);
      expect(body.alerts.map((a: SachetAlert) => a.id)).toEqual(['A1']);
      expect(body.occupancy.byShelter['001']).toEqual({ capacity: 60, dayCount: 10, nightCount: 37 });
      expect(body.occupancy.byShelter['002']).toBeNull();
      expect(body.air).toEqual({ aqi: 312, asOf: '2026-12-18T20:00' });
    }
  });
  it('needs sign-in', async () => {
    expect((await call('GET', '/feeds/current')).status).toBe(401);
  });
});

describe('clusters: kind, sensitive, blur', () => {
  it('defaults kind to street and exposes kind and sensitive', async () => {
    const { body } = await call('GET', '/clusters', { who: coordinator });
    const byId = Object.fromEntries(body.clusters.map((c: { id: string }) => [c.id, c]));
    expect(byId.K1.kind).toBe('hospital');
    expect(byId.K3.kind).toBe('street');
    expect(byId.K2.sensitive).toBe(true);
    expect(byId.K3.sensitive).toBe(false);
  });
  it('blurs a sensitive cluster for volunteers but not coordinators', async () => {
    const v = (await call('GET', '/clusters', { who: vol() })).body.clusters.find((c: { id: string }) => c.id === 'K2');
    expect(v.lat).toBe(28.63);
    expect(v.lon).toBe(77.21);
    expect(v.landmark).toBe('Women and children spot');
    const c = (await call('GET', '/clusters', { who: coordinator })).body.clusters.find((c: { id: string }) => c.id === 'K2');
    expect(c.lat).toBe(28.629234);
    expect(c.lon).toBe(77.213561);
  });
  it('does not blur ordinary clusters', async () => {
    const v = (await call('GET', '/clusters', { who: vol() })).body.clusters.find((c: { id: string }) => c.id === 'K3');
    expect(v.lat).toBe(28.6507);
  });
  it('board coverage blurs nothing (coordinators only) and the coverage list has no coordinates', async () => {
    await call('POST', '/clusters/K2/coverage', { who: vol(), body: { items: { blanket: 2 }, asleep: 5, wokeForTheft: false } });
    const b = await call('GET', '/board', { who: coordinator });
    expect(b.body.coverage[0].lat).toBe(28.629234);
    const list = await call('GET', '/coverage', { who: vol() });
    expect(JSON.stringify(list.body)).not.toContain('28.629');
  });
});

describe('POST /clusters/{id}/sighting', () => {
  it('stores a sighting with seenAt and no identifiers', async () => {
    const { status, body } = await call('POST', '/clusters/K3/sighting', { who: vol(), body: { kind: 'eviction' } });
    expect(status).toBe(201);
    expect(body.sighting).toMatchObject({ clusterId: 'K3', kind: 'eviction', seenAt: clock.toISOString() });
    expect(JSON.stringify(body)).not.toContain('vol-1');
    expect(repo.log.some((e) => e.type === 'sighting' && e.kind === 'eviction' && e.clusterId === 'K3')).toBe(true);
    expect(JSON.stringify(repo.log)).not.toContain('vol-1');
  });
  it('rejects unknown kinds, extra fields and unknown clusters', async () => {
    expect((await call('POST', '/clusters/K3/sighting', { who: vol(), body: { kind: 'police' } })).status).toBe(400);
    expect((await call('POST', '/clusters/K3/sighting', { who: vol(), body: { kind: 'moved', note: 'x' } })).status).toBe(400);
    expect((await call('POST', '/clusters/NOPE/sighting', { who: vol(), body: { kind: 'moved' } })).status).toBe(404);
  });
  it('is idempotent on the idempotency-key', async () => {
    const h = { 'idempotency-key': 'sight-1' };
    const a = await call('POST', '/clusters/K3/sighting', { who: vol(), body: { kind: 'moved' }, headers: h });
    const b = await call('POST', '/clusters/K3/sighting', { who: vol(), body: { kind: 'moved' }, headers: h });
    expect(a.body.sighting.id).toBe(b.body.sighting.id);
    const list = (await call('GET', '/clusters', { who: coordinator })).body.clusters.find((c: { id: string }) => c.id === 'K3');
    expect(list.sightings).toHaveLength(1);
  });
  it('is not open to shelters', async () => {
    expect((await call('POST', '/clusters/K3/sighting', { who: shelter1, body: { kind: 'moved' } })).status).toBe(403);
  });
  it('coordinators see the details, volunteers only "moved/cleared at HH:MM"', async () => {
    await call('POST', '/clusters/K3/sighting', { who: vol(), body: { kind: 'eviction' } });
    clock = new Date('2026-12-18T17:40:00.000Z'); // 23:10 IST
    await call('POST', '/clusters/K3/sighting', { who: vol(2), body: { kind: 'moved' } });
    const c = (await call('GET', '/clusters', { who: coordinator })).body.clusters.find((x: { id: string }) => x.id === 'K3');
    expect(c.sightings.map((s: { kind: string }) => s.kind).sort()).toEqual(['eviction', 'moved']);
    expect(c.reported).toEqual({ kind: 'moved', at: '23:10' });
    expect(c.sightings.map((x: { kind: string }) => x.kind)).toContain('eviction');
    const v = (await call('GET', '/clusters', { who: vol() })).body.clusters.find((x: { id: string }) => x.id === 'K3');
    expect(v.sightings).toBeUndefined();
    expect(v.reported).toEqual({ kind: 'moved', at: '23:10' });
  });
  it('a lone eviction report reads as "moved" to volunteers, with no detail', async () => {
    await call('POST', '/clusters/K3/sighting', { who: vol(), body: { kind: 'eviction' } });
    const v = (await call('GET', '/clusters', { who: vol() })).body.clusters.find((x: { id: string }) => x.id === 'K3');
    expect(v.reported).toEqual({ kind: 'moved', at: '21:00' });
    expect(JSON.stringify(v)).not.toContain('eviction');
  });
  it('sightings fade after 18 hours', async () => {
    await call('POST', '/clusters/K3/sighting', { who: vol(), body: { kind: 'cleared' } });
    clock = new Date(clock.getTime() + 19 * 3600_000);
    const v = (await call('GET', '/clusters', { who: vol() })).body.clusters.find((x: { id: string }) => x.id === 'K3');
    expect(v.reported).toBeNull();
  });
});

describe('DELETE /me', () => {
  async function claimOne() {
    await repo.putStock('P1', { blanket: 10 });
    const need = await repo.upsertNeed({ shelterId: 'S1', remaining: { blanket: 5 }, requested: { blanket: 5 }, flags, peopleTonight: 5, source: 'app' });
    const r = await call('POST', '/claims', { who: vol(), body: { claimId: 'c1', pointId: 'P1', needId: need.id, item: 'blanket', qty: 2 } });
    expect(r.status).toBe(201);
    await call('POST', '/claims/c1/delivered', { who: vol(), body: {} });
  }
  it('anonymises claim history and coverage, keeps others, returns deleted:true', async () => {
    await claimOne();
    await call('POST', '/clusters/K3/coverage', { who: vol(), body: { items: { blanket: 2 }, asleep: 3, wokeForTheft: false } });
    await call('POST', '/clusters/K3/coverage', { who: vol(2), body: { items: { blanket: 1 }, asleep: 1, wokeForTheft: false } });
    const { status, body } = await call('DELETE', '/me', { who: vol() });
    expect(status).toBe(200);
    expect(body).toEqual({ deleted: true });
    expect(repo.claims.get('c1')!.volunteerId).toBe('deleted-user');
    expect((await call('GET', '/claims/mine', { who: vol() })).body.claims).toEqual([]);
    const all = await deps.clusters.coverageForNight('2026-12-18');
    expect(all.map((c) => c.by).sort()).toEqual(['deleted-user', 'vol-2']);
  });
  it('the audit event keeps counts only', async () => {
    await claimOne();
    await call('DELETE', '/me', { who: vol() });
    const ev = repo.log.find((e) => e.type === 'user_deleted');
    expect(ev).toBeDefined();
    expect(JSON.stringify(ev)).not.toContain('vol-1');
    expect(ev!.claims).toBe(1);
  });
  it('works for shelter and coordinator accounts and needs sign-in', async () => {
    expect((await call('DELETE', '/me', { who: shelter1 })).body).toEqual({ deleted: true });
    expect((await call('DELETE', '/me', { who: coordinator })).body).toEqual({ deleted: true });
    expect((await call('DELETE', '/me')).status).toBe(401);
  });
  it('is idempotent', async () => {
    await claimOne();
    await call('DELETE', '/me', { who: vol() });
    expect((await call('DELETE', '/me', { who: vol() })).body).toEqual({ deleted: true });
  });
});

describe('GET /rescue-vans', () => {
  it('returns the directory to any signed-in role; an unverified van has phone null', async () => {
    make({ rescueVans: { vans: [{ id: 'V01', phone: '011-1', verified: false }, { id: 'V02', label: 'Van 2', ngo: 'X', phone: '011-2', verified: true }] } });
    const { status, body } = await call('GET', '/rescue-vans', { who: vol() });
    expect(status).toBe(200);
    expect(body.vans[0]).toMatchObject({ id: 'V01', label: 'V01', ngo: null, phone: null, verified: false });
    expect(body.vans[1]).toMatchObject({ id: 'V02', label: 'Van 2', ngo: 'X', phone: '011-2', verified: true });
    expect((await call('GET', '/rescue-vans')).status).toBe(401);
  });
});

describe('need flags', () => {
  it('accepts womanVolunteer and washShelterBlankets', async () => {
    const r = await call('POST', '/needs', { who: shelter1, body: {
      shelterId: 'S1', counts: { blanket: 5 }, peopleTonight: 5,
      flags: { ...flags, womanVolunteer: true, washShelterBlankets: true },
    } });
    expect(r.status).toBe(201);
    expect(r.body.need.flags.womanVolunteer).toBe(true);
    expect(r.body.need.flags.washShelterBlankets).toBe(true);
  });
});

describe('Wave 2B extras', () => {
  it('/runs carries flags per run and volunteer-safe sightings', async () => {
    await repo.putStock('P1', { blanket: 10 });
    await repo.upsertNeed({ shelterId: 'S1', remaining: { blanket: 5 }, requested: { blanket: 5 }, flags: { ...flags, womanVolunteer: true, washShelterBlankets: true }, peopleTonight: 5, source: 'app' });
    await call('POST', '/clusters/K3/sighting', { who: vol(), body: { kind: 'eviction' } });
    const { body } = await call('GET', '/runs', { who: vol() });
    expect(body.runs[0].flags).toEqual({ womenChildren: false, elderly: false, wetNight: false, womanVolunteer: true, washShelterBlankets: true });
    expect(body.sightings).toEqual([{ clusterId: 'K3', kind: 'moved', at: '21:00' }]);
    expect(JSON.stringify(body.sightings)).not.toContain('eviction');
  });
  it('/board carries sightings, idRefusals and snapshots for coordinators', async () => {
    await call('POST', '/clusters/K3/sighting', { who: vol(), body: { kind: 'eviction' } });
    await call('POST', '/refusals', { who: vol(), body: {} });
    await call('POST', '/refusals', { who: shelter1, body: { shelterId: 'S1' } });
    make({ clusters: deps.clusters, snapshots: async () => [{ hour: '21', at: 'a', unmetByItem: { blanket: 9 }, openNeeds: 2, activeClaims: 1, clustersCovered: 0 } as never] });
    const { body } = await call('GET', '/board', { who: coordinator });
    expect(body.sightings).toEqual([expect.objectContaining({ clusterId: 'K3', kind: 'eviction' })]);
    expect(body.idRefusals).toBe(2);
    expect(body.snapshots.nine).toMatchObject({ unmetByItem: { blanket: 9 } });
    expect(body.snapshots.eleven).toBeNull();
  });
  it('POST /refusals counts per night, stores no identifiers, validates, and is role-gated', async () => {
    await call('POST', '/refusals', { who: vol(), body: {} });
    await call('POST', '/refusals', { who: vol(2), body: { shelterId: 'S1' } });
    expect((await call('GET', '/board', { who: coordinator })).body.idRefusals).toBe(2);
    expect(JSON.stringify(repo.log.filter((e) => e.type === 'id_refusal'))).not.toContain('vol-');
    expect((await call('POST', '/refusals', { who: vol(), body: { name: 'x' } })).status).toBe(400);
    expect((await call('POST', '/refusals', { body: {} })).status).toBe(401);
  });
  it('POST /refusals only names a real shelter, and a caretaker only their own', async () => {
    expect((await call('POST', '/refusals', { who: vol(), body: { shelterId: 'NOPE' } })).status).toBe(404);
    expect((await call('POST', '/refusals', { who: shelter1, body: { shelterId: 'S2' } })).status).toBe(403);
    expect((await call('POST', '/refusals', { who: shelter1, body: { shelterId: 'S1' } })).status).toBe(201);
  });
});
