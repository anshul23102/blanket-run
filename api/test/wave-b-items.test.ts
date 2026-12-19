import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import type { CollectionPoint, ColdNight, Shelter } from '../../core/src/types.js';
import { ITEM_TYPES, holdMinutesFor, CLAIM_HOLD_MINUTES } from '../../core/src/types.js';
import { createHandler, createMemoryClusterStore, type Deps, type Log } from '../src/http.js';
import { scheduleTime } from '../src/expiry.js';
import { createFakeRepo, type FakeRepo } from './fakes/fake-repo.js';
import { repo as realRepo, id, baseNeed } from './helpers.js';

const shelters: Shelter[] = [{ id: 'S1', name: 'Shelter one', district: 'Central', purpose: 'general', capacity: 100, lat: 28.64, lon: 77.23, locationKnown: true }];
const points: CollectionPoint[] = [
  { id: 'P1', name: 'Demo point 1', lat: 28.63, lon: 77.21 },
  { id: 'P9', name: 'Far point', lat: 28.9, lon: 77.4 }, // more than 5 km from S1
];
const night: ColdNight = { date: '2026-12-18', minTempC: 3, departureC: null, wet: false, level: 'cold_wave' };
const NINE_PM_IST = new Date('2026-12-18T15:30:00.000Z');

let repo: FakeRepo;
let handle: (e: APIGatewayProxyEventV2) => Promise<APIGatewayProxyStructuredResultV2>;
const quiet: Log = { info() {}, warn() {}, error() {} };

beforeEach(() => {
  process.env.DEV_AUTH = '1';
  repo = createFakeRepo(() => NINE_PM_IST);
  const deps: Deps = { repo, shelters, points, clusters: createMemoryClusterStore([]), getNight: async () => night, now: () => NINE_PM_IST, logger: quiet };
  handle = createHandler(deps);
});
afterEach(() => { delete process.env.DEV_AUTH; });

async function call(method: string, path: string, role: string, body?: unknown) {
  const r = await handle({
    version: '2.0', routeKey: '$default', rawPath: path.split('?')[0], rawQueryString: path.split('?')[1] ?? '',
    queryStringParameters: path.includes('?') ? Object.fromEntries(new URLSearchParams(path.split('?')[1])) : undefined,
    headers: { 'content-type': 'application/json', 'x-dev-role': role, 'x-dev-sub': `${role}-1`, 'x-dev-shelter': 'S1', 'x-dev-point': 'P1' },
    requestContext: { http: { method, path: path.split('?')[0], protocol: 'HTTP/1.1', sourceIp: '1.1.1.1', userAgent: 'test' } } as never,
    isBase64Encoded: false, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  } as APIGatewayProxyEventV2) as APIGatewayProxyStructuredResultV2;
  return { status: r.statusCode ?? 0, body: r.body ? JSON.parse(r.body) : undefined };
}

describe('every item id is accepted by the API (no hand-written lists)', () => {
  it.each(ITEM_TYPES.map((i) => [i]))('stock, need and claim accept %s', async (item) => {
    const s = await call('POST', '/stock/P1', 'point', { counts: { [item]: 30 } });
    expect([200, 201, 204]).toContain(s.status);
    const n = await call('POST', '/needs', 'shelter', {
      shelterId: 'S1', counts: { [item]: 10 }, flags: { womenChildren: false, elderly: false, wetNight: false }, peopleTonight: 20,
    });
    expect(n.status).toBe(201);
    const needId = n.body.need.id as string;
    const c = await call('POST', '/claims', 'volunteer', { claimId: `c-${item}`, pointId: 'P1', needId, item, qty: 4 });
    expect(c.status).toBe(201);
    const held = new Date(c.body.claim.expiresAt).getTime() - NINE_PM_IST.getTime();
    expect(held).toBe(holdMinutesFor(item) * 60_000);
  });
  it('rejects an id that is not in the catalogue (no free-text items)', async () => {
    const r = await call('POST', '/needs', 'shelter', { shelterId: 'S1', counts: { sofa: 2 }, flags: { womenChildren: false, elderly: false, wetNight: false }, peopleTonight: 5 });
    expect(r.status).toBe(400);
    const c = await call('POST', '/claims', 'volunteer', { claimId: 'c-x', pointId: 'P1', needId: 'n', item: 'medicine', qty: 1 });
    expect(c.status).toBe(400);
  });
});

describe('claim quantity cap', () => {
  async function seed(item: string, stock: number, need: number) {
    await call('POST', '/stock/P1', 'point', { counts: { [item]: stock } });
    const n = await call('POST', '/needs', 'shelter', { shelterId: 'S1', counts: { [item]: need }, flags: { womenChildren: false, elderly: false, wetNight: false }, peopleTonight: 20 });
    return n.body.need.id as string;
  }
  it('pieces and packs stay capped at 50', async () => {
    const needId = await seed('blanket', 500, 500);
    expect((await call('POST', '/claims', 'volunteer', { claimId: 'c-51', pointId: 'P1', needId, item: 'blanket', qty: 51 })).status).toBe(400);
    expect((await call('POST', '/claims', 'volunteer', { claimId: 'c-50', pointId: 'P1', needId, item: 'blanket', qty: 50 })).status).toBe(201);
    const n2 = await seed('biscuits', 500, 500);
    expect((await call('POST', '/claims', 'volunteer', { claimId: 'c-b51', pointId: 'P1', needId: n2, item: 'biscuits', qty: 51 })).status).toBe(400);
  });
  it('servings of tea and food go up to 200', async () => {
    const needId = await seed('hot_tea', 500, 500);
    expect((await call('POST', '/claims', 'volunteer', { claimId: 'c-t201', pointId: 'P1', needId, item: 'hot_tea', qty: 201 })).status).toBe(400);
    expect((await call('POST', '/claims', 'volunteer', { claimId: 'c-t200', pointId: 'P1', needId, item: 'hot_tea', qty: 200 })).status).toBe(201);
  });
});

describe('perishable runs', () => {
  it('GET /runs never proposes tea from a point more than 5 km away, but still proposes a blanket', async () => {
    await call('POST', '/stock/P9', 'coordinator', { counts: { hot_tea: 100, blanket: 100 } });
    await call('POST', '/needs', 'shelter', { shelterId: 'S1', counts: { hot_tea: 20, blanket: 20 }, flags: { womenChildren: false, elderly: false, wetNight: false }, peopleTonight: 30 });
    const r = await call('GET', '/runs?lat=28.64&lon=77.23', 'volunteer');
    expect(r.status).toBe(200);
    const items = (r.body.runs as { item: string }[]).map((x) => x.item);
    expect(items).toContain('blanket');
    expect(items).not.toContain('hot_tea');
  });
});

describe('old data keeps working', () => {
  it('a claim without any new field still has a 45 minute hold, and a perishable one 20', async () => {
    expect(holdMinutesFor('blanket')).toBe(CLAIM_HOLD_MINUTES);
    expect(holdMinutesFor('hot_tea')).toBe(20);
  });
  it('scheduling uses the claim\'s own expiresAt (20 minute tea claim is scheduled at +20 min)', () => {
    const at = new Date(NINE_PM_IST.getTime() + 20 * 60_000).toISOString();
    expect(scheduleTime(at).slice(0, 16)).toBe(at.slice(0, 16));
  });
});

describe('real DynamoDB: per-item expiry', () => {
  const NOW = new Date('2026-12-18T20:00:00.000Z');
  const plus = (m: number) => new Date(NOW.getTime() + m * 60_000);

  it('a hot tea claim expires after 20 minutes and restores stock and need; a blanket claim still holds 45', async () => {
    const pointId = id('P');
    await realRepo.putStock(pointId, { hot_tea: 100, blanket: 50 });
    const n = await realRepo.upsertNeed({ ...baseNeed(id('S'), 0), remaining: { hot_tea: 60, blanket: 10 }, requested: { hot_tea: 60, blanket: 10 } });
    const tea = id('C'); const bl = id('C');
    const a = await realRepo.claim({ claimId: tea, volunteerId: 'v1', pointId, needId: n.id, item: 'hot_tea', qty: 40, now: NOW });
    const b = await realRepo.claim({ claimId: bl, volunteerId: 'v2', pointId, needId: n.id, item: 'blanket', qty: 5, now: NOW });
    expect(a.ok && a.claim.expiresAt).toBe(plus(20).toISOString());
    expect(b.ok && b.claim.expiresAt).toBe(plus(45).toISOString());
    expect(await realRepo.expire(tea, plus(19))).toBe(false);
    expect(await realRepo.expire(tea, plus(20))).toBe(true);
    expect((await realRepo.getStock(pointId))!.available.hot_tea).toBe(100);
    expect((await realRepo.getNeed(n.id))!.remaining.hot_tea).toBe(60);
    expect(await realRepo.expire(bl, plus(30))).toBe(false); // the blanket claim is still held
    expect(await realRepo.expire(bl, plus(45))).toBe(true);
  });

  it('a claim stored before this change (no item-specific hold) still expires at its own expiresAt', async () => {
    const pointId = id('P');
    await realRepo.putStock(pointId, { blanket: 10 });
    const n = await realRepo.upsertNeed(baseNeed(id('S'), 10));
    const cid = id('C');
    const r = await realRepo.claim({ claimId: cid, volunteerId: 'v1', pointId, needId: n.id, item: 'blanket', qty: 3, now: NOW });
    expect(r.ok && r.claim.expiresAt).toBe(plus(45).toISOString());
    expect(await realRepo.expire(cid, plus(45))).toBe(true);
  });
});
