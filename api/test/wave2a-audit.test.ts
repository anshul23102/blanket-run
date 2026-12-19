// Wave 2A item 3: audit-log completeness, phone time (clientAt), 400-day TTLs, duplicate-warning events,
// hourly unmet-need snapshots.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { GetCommand } from '@aws-sdk/lib-dynamodb';
import type { Cluster, CollectionPoint, ColdNight, Shelter } from '../../core/src/types.js';
import { createHandler, createMemoryClusterStore, type Deps } from '../src/http.js';
import { createMemoryTokenStore } from '../src/tokens.js';
import { createFakeRepo, type FakeRepo } from './fakes/fake-repo.js';
import { createFanoutFakeRepo } from './fakes/fanout-fake-repo.js';
import { redirectClaims } from '../src/fanout.js';
import { client, repo as dbRepo, id, baseNeed } from './helpers.js';
import { TABLE_NAME } from '../src/table.js';
import { createDynamoClusterStore } from '../src/cluster-store.js';
import { buildSnapshot, writeSnapshot, runHourlySnapshot, EVENT_TTL_DAYS } from '../src/snapshot.js';

const shelters: Shelter[] = [
  { id: 'S1', name: 'One', district: 'Central', purpose: 'general', capacity: 100, lat: 28.64, lon: 77.23, locationKnown: true },
  { id: 'S2', name: 'Two', district: 'South', purpose: 'general', capacity: 100, lat: 28.57, lon: 77.21, locationKnown: true },
];
const points: CollectionPoint[] = [{ id: 'P1', name: 'Point 1', lat: 28.63, lon: 77.21 }];
const night: ColdNight = { date: '2026-12-18', minTempC: 3, departureC: null, wet: false, level: 'cold_wave' };
const NINE_PM = new Date('2026-12-18T15:30:00.000Z');
const quiet = { info() {}, warn() {}, error() {} };
// A and B are 100 m apart, C is far away.
const clusters: Cluster[] = [
  { id: 'KA', landmark: 'A', lat: 28.6000, lon: 77.2000, approxCount: 20, simulated: true },
  { id: 'KB', landmark: 'B', lat: 28.6009, lon: 77.2000, approxCount: 20, simulated: true },
  { id: 'KC', landmark: 'C', lat: 28.6500, lon: 77.2500, approxCount: 20, simulated: true },
];
const flags = { womenChildren: false, elderly: false, wetNight: false };

let repo: FakeRepo; let clock: Date; let handle: ReturnType<typeof createHandler>; let deps: Deps;
beforeEach(() => {
  process.env.DEV_AUTH = '1'; process.env.TOKEN_KEY = 'k';
  clock = NINE_PM; repo = createFakeRepo(() => clock);
  deps = { repo, shelters, points, clusters: createMemoryClusterStore(clusters), getNight: async () => night, now: () => clock, logger: quiet, tokens: createMemoryTokenStore() };
  handle = createHandler(deps);
});
afterEach(() => { delete process.env.DEV_AUTH; delete process.env.TOKEN_KEY; });

function ev(method: string, path: string, who: string, body?: unknown, headers: Record<string, string> = {}): APIGatewayProxyEventV2 {
  return {
    version: '2.0', routeKey: '$default', rawPath: path, rawQueryString: '',
    headers: { 'content-type': 'application/json', 'x-dev-role': who === 'coord' ? 'coordinator' : who === 'shelter' ? 'shelter' : 'volunteer', 'x-dev-sub': `${who}-1`, ...(who === 'shelter' ? { 'x-dev-shelter': 'S1' } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body), isBase64Encoded: false,
    requestContext: { accountId: 'l', apiId: 'l', domainName: 'l', domainPrefix: 'l', http: { method, path, protocol: 'HTTP/1.1', sourceIp: '1.1.1.1', userAgent: 't' }, requestId: 'r', routeKey: '$default', stage: '$default', time: '', timeEpoch: 0 },
  } as APIGatewayProxyEventV2;
}
async function call(method: string, path: string, who: string, body?: unknown, headers?: Record<string, string>) {
  const res = await handle(ev(method, path, who, body, headers));
  return { status: res.statusCode!, body: res.body ? JSON.parse(res.body) : undefined };
}
const events = (type: string) => repo.log.filter((e) => e.type === type);

describe('events from the HTTP layer', () => {
  it('stock writes log stock_set with before and after', async () => {
    await call('POST', '/stock/P1', 'coord', { counts: { blanket: 10 } });
    await call('POST', '/stock/P1', 'coord', { counts: { blanket: 7, socks: 3 } });
    const evs = events('stock_set');
    expect(evs).toHaveLength(2);
    expect(evs[0]).toMatchObject({ pointId: 'P1', before: {}, after: { blanket: 10 } });
    expect(evs[1]).toMatchObject({ before: { blanket: 10 }, after: { blanket: 7, socks: 3 } });
  });
  it('picking logs picked once, with the claim ids and phone time', async () => {
    await repo.putStock('P1', { blanket: 5 });
    const need = await repo.upsertNeed({ shelterId: 'S1', remaining: { blanket: 5 }, requested: { blanket: 5 }, flags, peopleTonight: 5, source: 'app' });
    await call('POST', '/claims', 'vol', { claimId: 'c1', pointId: 'P1', needId: need.id, item: 'blanket', qty: 2 });
    const clientAt = '2026-12-18T15:20:00.000Z';
    await call('POST', '/claims/c1/picked', 'vol', {}, { 'x-client-at': clientAt });
    await call('POST', '/claims/c1/picked', 'vol', {}, { 'x-client-at': clientAt }); // a retry
    const evs = events('picked');
    expect(evs).toHaveLength(1);
    expect(evs[0]).toMatchObject({ claimId: 'c1', needId: need.id, pointId: 'P1', item: 'blanket', qty: 2, clientAt });
    expect(JSON.stringify(evs)).not.toContain('vol-1');
  });
  it('claim, deliver and coverage store clientAt next to server time', async () => {
    await repo.putStock('P1', { blanket: 5 });
    const need = await repo.upsertNeed({ shelterId: 'S1', remaining: { blanket: 5 }, requested: { blanket: 5 }, flags, peopleTonight: 5, source: 'app' });
    const t1 = '2026-12-18T15:10:00.000Z';
    await call('POST', '/claims', 'vol', { claimId: 'c1', pointId: 'P1', needId: need.id, item: 'blanket', qty: 2, clientAt: t1 });
    await call('POST', '/claims/c1/delivered', 'vol', {}, { 'x-client-at': '2026-12-18T15:25:00.000Z' });
    await call('POST', '/clusters/KC/coverage', 'vol', { items: { blanket: 1 }, asleep: 2, wokeForTheft: false, clientAt: '2026-12-18T15:00:00.000Z' });
    expect(events('claimed')[0]).toMatchObject({ clientAt: t1, at: NINE_PM.toISOString() });
    expect(events('delivered')[0]).toMatchObject({ clientAt: '2026-12-18T15:25:00.000Z' });
    expect(events('coverage')[0]).toMatchObject({ clientAt: '2026-12-18T15:00:00.000Z' });
  });
  it('ignores a clientAt that is not a timestamp', async () => {
    await call('POST', '/stock/P1', 'coord', { counts: { blanket: 1 } }, { 'x-client-at': 'yesterday-ish' });
    expect(events('stock_set')[0]!.clientAt).toBeUndefined();
    const bad = await call('POST', '/clusters/KC/sighting', 'vol', { kind: 'moved', clientAt: 'nope' });
    expect(bad.status).toBe(400);
  });
  it('coverage logs a coverage event with counts only, once even when retried', async () => {
    const body = { coverageId: 'cv1', items: { blanket: 3 }, asleep: 4, wokeForTheft: true };
    await call('POST', '/clusters/KC/coverage', 'vol', body);
    await call('POST', '/clusters/KC/coverage', 'vol', body);
    const evs = events('coverage');
    expect(evs).toHaveLength(1);
    expect(evs[0]).toMatchObject({ clusterId: 'KC', coverageId: 'cv1', items: { blanket: 3 }, asleep: 4, wokeForTheft: true });
    expect(JSON.stringify(evs)).not.toContain('vol-1');
  });
  it('need_created and received carry clientAt', async () => {
    await call('POST', '/needs', 'shelter', { shelterId: 'S1', counts: { blanket: 5 }, peopleTonight: 5, flags }, { 'x-client-at': '2026-12-18T14:00:00.000Z', 'idempotency-key': 'n1' });
    await call('POST', '/needs/n1/confirm', 'shelter', { received: { blanket: 2 } }, { 'x-client-at': '2026-12-18T14:30:00.000Z', 'idempotency-key': 'r1' });
    expect(events('need_created')[0]!.clientAt).toBe('2026-12-18T14:00:00.000Z');
    expect(events('received')[0]!.clientAt).toBe('2026-12-18T14:30:00.000Z');
  });
});

describe('duplicate warning (200 m) is checked before the drop is saved', () => {
  const drop = { items: { blanket: 2 }, asleep: 3, wokeForTheft: false };
  it('no warning when nothing is nearby', async () => {
    await call('POST', '/clusters/KC/coverage', 'vol', drop);
    expect(events('dup_warning')).toHaveLength(0);
  });
  it('a drop 100 m from tonight\'s coverage logs dup_warning then dup_overridden and is saved', async () => {
    await call('POST', '/clusters/KA/coverage', 'vol', drop);
    const r = await call('POST', '/clusters/KB/coverage', 'vol', { ...drop, proceed: true });
    expect(r.status).toBe(201);
    expect(r.body.alreadyCovered).toBe(true);
    expect(events('dup_warning')).toHaveLength(1);
    expect(events('dup_warning')[0]).toMatchObject({ clusterId: 'KB', nearby: 1 });
    expect(events('dup_overridden')).toHaveLength(1);
    expect(events('dup_skipped')).toHaveLength(0);
    expect((await deps.clusters.coverageForNight('2026-12-18')).filter((c) => c.clusterId === 'KB')).toHaveLength(1);
  });
  it('proceed:false means the volunteer skipped: nothing is saved and dup_skipped is logged', async () => {
    await call('POST', '/clusters/KA/coverage', 'vol', drop);
    const r = await call('POST', '/clusters/KB/coverage', 'vol', { ...drop, proceed: false });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ skipped: true, alreadyCovered: true });
    expect(r.body.nearby).toHaveLength(1);
    expect(events('dup_skipped')).toHaveLength(1);
    expect(events('dup_warning')).toHaveLength(1);
    expect(events('dup_overridden')).toHaveLength(0);
    expect((await deps.clusters.coverageForNight('2026-12-18')).filter((c) => c.clusterId === 'KB')).toHaveLength(0);
  });
  it('without proceed (older clients) the drop is still saved and the override is recorded as unconfirmed', async () => {
    await call('POST', '/clusters/KA/coverage', 'vol', drop);
    const r = await call('POST', '/clusters/KB/coverage', 'vol', drop);
    expect(r.status).toBe(201);
    expect(events('dup_overridden')[0]).toMatchObject({ confirmed: false });
  });
  it('proceed:false with nothing nearby still saves (there was no warning to heed)', async () => {
    const r = await call('POST', '/clusters/KC/coverage', 'vol', { ...drop, proceed: false });
    expect(r.status).toBe(201);
  });
});

describe('redirect event', () => {
  it('redirectClaims logs redirected with the new need, counts only', async () => {
    const r = createFanoutFakeRepo();
    await r.putStock('P1', { blanket: 20 });
    await r.upsertNeed({ id: 'N1', shelterId: 'S1', remaining: { blanket: 10 }, requested: { blanket: 10 }, flags, peopleTonight: 10, source: 'app' });
    await r.upsertNeed({ id: 'N2', shelterId: 'S2', remaining: { blanket: 10 }, requested: { blanket: 10 }, flags, peopleTonight: 10, source: 'app' });
    await r.claim({ claimId: 'CA', volunteerId: 'vol-a', pointId: 'P1', needId: 'N1', item: 'blanket', qty: 4, now: NINE_PM });
    const ctx = { shelters: new Map(shelters.map((s) => [s.id, s])), points, night };
    const out = await redirectClaims([{ claim: r.claims.get('CA')!, reason: 'need_reduced' }], {
      publish: async () => {}, repo: r, context: async () => ctx, markRedirected: async () => true,
    }, NINE_PM);
    expect(out).toHaveLength(1);
    expect(r.logged).toHaveLength(1);
    expect(r.logged[0]).toMatchObject({ type: 'redirected', claimId: 'CA', fromNeedId: 'N1', toNeedId: 'N2', item: 'blanket', qty: 4, reason: 'need_reduced' });
    expect(JSON.stringify(r.logged)).not.toContain('vol-a');
  });
  it('is not logged when the claim was already marked', async () => {
    const r = createFanoutFakeRepo();
    await r.putStock('P1', { blanket: 20 });
    await r.upsertNeed({ id: 'N1', shelterId: 'S1', remaining: { blanket: 10 }, requested: { blanket: 10 }, flags, peopleTonight: 10, source: 'app' });
    await r.claim({ claimId: 'CA', volunteerId: 'vol-a', pointId: 'P1', needId: 'N1', item: 'blanket', qty: 4, now: NINE_PM });
    await redirectClaims([{ claim: r.claims.get('CA')!, reason: 'need_reduced' }], {
      publish: async () => {}, repo: r, context: async () => ({ shelters: new Map(), points, night }), markRedirected: async () => false,
    }, NINE_PM);
    expect(r.logged).toHaveLength(0);
  });
});

describe('DynamoDB: events carry clientAt and live 400 days; coverage too', () => {
  const evOf = async (type: string, date: string, pred: (e: any) => boolean) => (await dbRepo.events(date)).filter((e) => e.type === type).find(pred);
  it('markPicked logs picked once (with clientAt) and delivered/claimed carry clientAt', async () => {
    const p = id('P'); const s = id('S'); const v = id('vol'); const c = id('c');
    await dbRepo.putStock(p, { blanket: 5 });
    const need = await dbRepo.upsertNeed(baseNeed(s, 5));
    const now = new Date();
    const date = new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
    await dbRepo.claim({ claimId: c, volunteerId: v, pointId: p, needId: need.id, item: 'blanket', qty: 2, now, clientAt: '2026-01-01T00:00:01.000Z' });
    await dbRepo.markPicked(c, v, now, '2026-01-01T00:00:02.000Z');
    await dbRepo.markPicked(c, v, now, '2026-01-01T00:00:02.000Z');
    await dbRepo.deliver(c, v, now, '2026-01-01T00:00:03.000Z');
    expect((await dbRepo.events(date)).filter((e) => e.type === 'picked' && e.claimId === c)).toHaveLength(1);
    expect(await evOf('claimed', date, (e) => e.claimId === c)).toMatchObject({ clientAt: '2026-01-01T00:00:01.000Z' });
    expect(await evOf('picked', date, (e) => e.claimId === c)).toMatchObject({ clientAt: '2026-01-01T00:00:02.000Z', needId: need.id, pointId: p, item: 'blanket', qty: 2 });
    expect(await evOf('delivered', date, (e) => e.claimId === c)).toMatchObject({ clientAt: '2026-01-01T00:00:03.000Z' });
  });
  it('putStock logs stock_set with before and after', async () => {
    const p = id('P');
    await dbRepo.putStock(p, { blanket: 5 });
    await dbRepo.putStock(p, { blanket: 3, cap: 1 }, new Date(), '2026-01-01T00:00:09.000Z');
    const date = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
    const evs = (await dbRepo.events(date)).filter((e) => e.type === 'stock_set' && e.pointId === p);
    expect(evs).toHaveLength(2);
    expect(evs.find((e) => (e.after as any).cap === 1)).toMatchObject({ before: { blanket: 5 }, after: { blanket: 3, cap: 1 }, clientAt: '2026-01-01T00:00:09.000Z' });
  });
  it('events and coverage expire after 400 days, not 90 or 60', async () => {
    expect(EVENT_TTL_DAYS).toBe(400);
    const p = id('P');
    const now = new Date();
    await dbRepo.putStock(p, { blanket: 1 }, now);
    const date = new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
    // read the raw event item to see its ttl
    const { QueryCommand } = await import('@aws-sdk/lib-dynamodb');
    // A day's audit log can exceed DynamoDB's 1 MB page limit after many test runs, so read every page.
    let mine: Record<string, any> | undefined;
    let startKey: Record<string, any> | undefined;
    do {
      const r = await client.send(new QueryCommand({ TableName: TABLE_NAME, KeyConditionExpression: 'PK = :p', ExpressionAttributeValues: { ':p': `EVENT#${date}` }, ExclusiveStartKey: startKey }));
      mine = r.Items!.find((i) => i.pointId === p);
      startKey = mine ? undefined : r.LastEvaluatedKey;
    } while (!mine && startKey);
    if (!mine) throw new Error('event item not found');
    const days = (mine.ttl - Math.floor(now.getTime() / 1000)) / 86_400;
    expect(days).toBeGreaterThan(399); expect(days).toBeLessThan(401);

    const store = createDynamoClusterStore(client, TABLE_NAME, { seed: async () => [] });
    const cid = id('cv'); const n = `2026-10-${id('n')}`;
    await store.addCoverage({ id: cid, clusterId: 'K1', night: n, at: now.toISOString(), items: { blanket: 1 }, asleep: 1, wokeForTheft: false, by: 'u' });
    const raw = (await client.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `COVER#${n}`, SK: `K1#${cid}` } }))).Item!;
    const cdays = (raw.ttl - Math.floor(now.getTime() / 1000)) / 86_400;
    expect(cdays).toBeGreaterThan(399); expect(cdays).toBeLessThan(401);
  });
});

describe('hourly unmet-need snapshot', () => {
  const need = (id: string, shelterId: string, remaining: Record<string, number>, extra = {}) => ({
    id, shelterId, remaining, requested: remaining, flags, peopleTonight: 10, status: 'open' as const, version: 1, createdAt: 'x',
    source: 'app' as const, delivered: {}, received: {}, ...extra,
  });
  const at = new Date('2026-12-18T17:35:00.000Z'); // 23:05 IST
  it('sums unmet by item and district, counts needs, claims, stock and clusters covered', () => {
    const snap = buildSnapshot({
      now: at, night, shelters,
      needs: [need('n1', 'S1', { blanket: 10, socks: 4 }), need('n2', 'S2', { blanket: 5 }), need('n3', 'S2', { blanket: 7 }, { needsReview: true })],
      claims: [
        { id: 'c1', volunteerId: 'v', pointId: 'P1', needId: 'n1', item: 'blanket', qty: 3, status: 'held', expiresAt: '', createdAt: '' },
        { id: 'c2', volunteerId: 'v', pointId: 'P1', needId: 'n2', item: 'blanket', qty: 2, status: 'picked', expiresAt: '', createdAt: '' },
      ],
      stock: [{ pointId: 'P1', available: { blanket: 20, socks: 1 }, version: 1 }],
      clusters: 3, clustersCovered: 1,
    });
    expect(snap).toMatchObject({
      night: '2026-12-18', hour: '23', level: 'cold_wave',
      unmetByItem: { blanket: 22, socks: 4 },
      unmetByDistrict: { Central: { blanket: 10, socks: 4 }, South: { blanket: 12 } },
      enRouteByItem: { blanket: 5 },
      stockByItem: { blanket: 20, socks: 1 },
      openNeeds: 3, needsFlagged: 1, activeClaims: 2, claimsHeld: 1, clustersCovered: 1, clustersTotal: 3,
    });
    expect(snap.at).toBe(at.toISOString());
  });
  it('an empty night is all zeros, with no person fields', () => {
    const snap = buildSnapshot({ now: at, night, shelters, needs: [], claims: [], stock: [], clusters: 0, clustersCovered: 0 });
    expect(snap.unmetByItem).toEqual({});
    expect(snap.openNeeds).toBe(0);
    expect(JSON.stringify(snap)).not.toMatch(/volunteer|vol-/);
  });
  it('writes SNAP#<night>/<HH> with a 400-day ttl, overwriting the same hour', async () => {
    const n = `2026-12-${id('x')}`;
    const snap = buildSnapshot({ now: at, night: { ...night, date: n }, shelters, needs: [], claims: [], stock: [], clusters: 0, clustersCovered: 0 });
    await writeSnapshot(client, TABLE_NAME, { ...snap, night: n });
    await writeSnapshot(client, TABLE_NAME, { ...snap, night: n, openNeeds: 9 });
    const raw = (await client.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `SNAP#${n}`, SK: '23' } }))).Item!;
    expect(raw.openNeeds).toBe(9);
    expect((raw.ttl - Math.floor(at.getTime() / 1000)) / 86_400).toBeGreaterThan(399);
  });
  it('runHourlySnapshot reads the repo, shelters and clusters, and never throws', async () => {
    const written: any[] = [];
    await repo.putStock('P1', { blanket: 8 });
    await repo.upsertNeed({ shelterId: 'S1', remaining: { blanket: 6 }, requested: { blanket: 6 }, flags, peopleTonight: 6, source: 'app' });
    await deps.clusters.addCoverage({ id: 'cv', clusterId: 'KA', night: '2026-12-18', at: NINE_PM.toISOString(), items: { blanket: 1 }, asleep: 1, wokeForTheft: false, by: 'u' });
    const ok = await runHourlySnapshot({ repo, shelters, clusters: deps.clusters, night, now: NINE_PM, write: async (s) => { written.push(s); } });
    expect(ok).toBe(true);
    expect(written[0]).toMatchObject({ unmetByItem: { blanket: 6 }, stockByItem: { blanket: 8 }, clustersTotal: 3, clustersCovered: 1, hour: '21' });
    const bad = await runHourlySnapshot({ repo, shelters, clusters: deps.clusters, night, now: NINE_PM, write: async () => { throw new Error('ddb'); } });
    expect(bad).toBe(false);
  });
});
