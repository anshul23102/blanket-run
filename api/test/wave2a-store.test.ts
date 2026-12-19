// Wave 2A item 1 on DynamoDB Local: sightings, anonymise, cluster kind sync, feed reader, repo.logEvent/anonymiseVolunteer.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { PutCommand, GetCommand } from '@aws-sdk/lib-dynamodb';
import { client, repo, id, baseNeed } from './helpers.js';
import { TABLE_NAME, ensureTable } from '../src/table.js';
import { createDynamoClusterStore, type Cluster } from '../src/cluster-store.js';
import { createDynamoFeedStore } from '../src/feeds/dynamo-store.js';
import { createDynamoFeedReader } from '../src/feeds/reader.js';
import { parseOccupancy } from '../src/feeds/dusib-occupancy.js';

const fx = (n: string) => readFileSync(new URL(`./fixtures/feeds/${n}`, import.meta.url), 'utf8');
const night = () => `2026-11-${id('n')}`;

describe('sightings on DynamoDB', () => {
  const store = createDynamoClusterStore(client, TABLE_NAME, { seed: async () => [] });
  it('stores a sighting once per id, with no author field', async () => {
    const n = night();
    const sg = { id: id('sg'), clusterId: 'K1', kind: 'eviction' as const, night: n, seenAt: '2026-12-18T16:00:00.000Z' };
    expect((await store.addSighting(sg)).created).toBe(true);
    const again = await store.addSighting({ ...sg, kind: 'moved' });
    expect(again.created).toBe(false);
    expect(again.sighting.kind).toBe('eviction');
    expect(await store.sightingsForNights([n])).toEqual([sg]);
    expect(await store.sightingsForNights([night()])).toEqual([]);
    const raw = (await client.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `SIGHT#${n}`, SK: `K1#${sg.id}` } }))).Item!;
    expect(Object.keys(raw).sort()).toEqual(['PK', 'SK', 'clusterId', 'entity', 'id', 'kind', 'night', 'seenAt', 'ttl']);
  });
});

describe('anonymiseUser on DynamoDB', () => {
  it('replaces only this user in the given nights', async () => {
    const store = createDynamoClusterStore(client, TABLE_NAME, { seed: async () => [] });
    const n = night(); const other = night();
    const mk = (by: string, nn: string) => ({ id: id('cov'), clusterId: 'K1', night: nn, at: '2026-12-18T16:00:00.000Z', items: { blanket: 1 }, asleep: 1, wokeForTheft: false, by });
    await store.addCoverage(mk('u-del', n)); await store.addCoverage(mk('u-keep', n)); await store.addCoverage(mk('u-del', other));
    expect(await store.anonymiseUser('u-del', [n])).toBe(1);
    expect((await store.coverageForNight(n)).map((c) => c.by).sort()).toEqual(['deleted-user', 'u-keep']);
    expect((await store.coverageForNight(other)).map((c) => c.by)).toEqual(['u-del']); // night not asked for
  });
});

describe('cluster kind and sensitive survive seeding', () => {
  it('seeds kind and sensitive, and syncs them onto an already-indexed cluster', async () => {
    const cid = id('KH');
    const base: Cluster = { id: cid, landmark: 'Hosp', lat: 28.5, lon: 77.2, approxCount: 5, simulated: true };
    await createDynamoClusterStore(client, TABLE_NAME, { seed: async () => [base] }).listClusters();
    expect((await createDynamoClusterStore(client, TABLE_NAME, { seed: async () => [] }).getCluster(cid))!.kind).toBeUndefined();
    // the file now says hospital + sensitive
    const store = createDynamoClusterStore(client, TABLE_NAME, { seed: async () => [{ ...base, kind: 'hospital', sensitive: true }] });
    const got = (await store.listClusters()).find((c) => c.id === cid)!;
    expect(got.kind).toBe('hospital');
    expect(got.sensitive).toBe(true);
    const fresh = id('KN');
    await createDynamoClusterStore(client, TABLE_NAME, { seed: async () => [{ ...base, id: fresh, kind: 'station' }] }).listClusters();
    expect((await createDynamoClusterStore(client, TABLE_NAME, { seed: async () => [] }).getCluster(fresh))!.kind).toBe('station');
  });
});

describe('feed reader on its own table', () => {
  const T = `BlanketRunFeedsW2A-${id('t')}`;
  beforeAll(async () => { await ensureTable(client, T); });
  it('is empty before any feed ran', async () => {
    const r = await createDynamoFeedReader(client, T).current(new Date('2026-12-19T05:00:00Z'));
    expect(r).toEqual({ alerts: [], occupancy: null, air: null });
  });
  it('reads what the feed store wrote: occupancy by NS code with nulls, air, unexpired alerts', async () => {
    const w = createDynamoFeedStore(client, T);
    const snap = parseOccupancy(fx('dusib-occupancy.html'), '2026-12-19T05:00:00.000Z');
    await w.putOccupancy(snap);
    await w.putAir({ source: 'open-meteo', time: '2026-12-19T10:00', pm25: 100, pm10: 150, usAqi: 312, fetchedAt: 'f' });
    const mk = (idn: string, expiresAt: string) => ({
      id: idn, sender: 'IMD', sent: '2026-12-19T01:00:00Z', event: 'Cold Wave', severity: 'Moderate', urgency: 'Expected',
      expiresAt, districts: ['New Delhi'], headline: { en: 'x' }, sourceUrl: 'u',
    });
    await w.putAlerts([mk('live', '2026-12-20T00:00:00Z'), mk('gone', '2026-12-18T00:00:00Z')], 'f');
    const r = await createDynamoFeedReader(client, T).current(new Date('2026-12-19T05:00:00Z'));
    expect(r.alerts.map((a) => a.id)).toEqual(['live']);
    expect(r.air).toEqual({ aqi: 312, asOf: '2026-12-19T10:00' });
    expect(r.occupancy!.total).toBe(4);
    expect(r.occupancy!.asOf).toBe(snap.asOf);
    const entries = Object.entries(r.occupancy!.byShelter);
    expect(entries).toHaveLength(4);
    expect(entries.some(([, v]) => v === null)).toBe(true); // a shelter that did not report is null, not zero
    const withData = entries.find(([, v]) => v !== null)!;
    expect(Object.keys(withData[1]!).sort()).toEqual(['capacity', 'dayCount', 'nightCount']);
    expect(r.occupancy!.reporting).toBeGreaterThan(0);
    expect(JSON.stringify(r)).not.toMatch(/@|\d{10}/);
  });
});

describe('repo.logEvent and anonymiseVolunteer', () => {
  it('logs an event with clientAt next to server time', async () => {
    const now = new Date('2026-12-18T17:00:00.000Z');
    await repo.logEvent('t_event', { clusterId: 'KX', kind: 'moved' }, now, '2026-12-18T16:40:00.000Z');
    const evs = (await repo.events('2026-12-18')).filter((e) => e.type === 't_event');
    expect(evs.at(-1)).toMatchObject({ at: now.toISOString(), clientAt: '2026-12-18T16:40:00.000Z', clusterId: 'KX' });
  });
  it('anonymises claims, drops the volunteer index and the active counter, keeps stock reconciled', async () => {
    const v = id('vol'); const p = id('P'); const sh = id('S');
    await repo.putStock(p, { blanket: 10 });
    const need = await repo.upsertNeed(baseNeed(sh, 5));
    const now = new Date();
    const c1 = id('c');
    expect((await repo.claim({ claimId: c1, volunteerId: v, pointId: p, needId: need.id, item: 'blanket', qty: 2, now, maxActive: 3 })).ok).toBe(true);
    await repo.deliver(c1, v, now);
    const c2 = id('c');
    await repo.claim({ claimId: c2, volunteerId: v, pointId: p, needId: need.id, item: 'blanket', qty: 1, now, maxActive: 3 });
    expect(await repo.anonymiseVolunteer(v)).toEqual({ claims: 2 });
    expect((await repo.getClaim(c1))!.volunteerId).toBe('deleted-user');
    expect(await repo.listClaimsForVolunteer(v)).toEqual([]);
    expect((await client.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `VOLACTIVE#${v}`, SK: 'META' } }))).Item).toBeUndefined();
    // the held claim is still the sweeper's: expiring it must work and give the unit back
    expect(await repo.expire(c2, new Date(Date.now() + 3600_000))).toBe(true);
    expect((await repo.getStock(p))!.available.blanket).toBe(8);
    // a second delete is a no-op
    expect(await repo.anonymiseVolunteer(v)).toEqual({ claims: 0 });
  });
});

describe('refusal counter on DynamoDB', () => {
  it('counts per night and survives concurrent increments', async () => {
    const store = createDynamoClusterStore(client, TABLE_NAME, { seed: async () => [] });
    const n = `2026-09-${id('r')}`;
    expect(await store.refusalsForNight(n)).toBe(0);
    await Promise.all(Array.from({ length: 12 }, () => store.addRefusal(n, '2026-12-18T16:00:00.000Z')));
    expect(await store.refusalsForNight(n)).toBe(12);
    expect(await store.refusalsForNight(`${n}x`)).toBe(0);
  });
});
