// Street clusters and per-night coverage on DynamoDB Local (DESIGN 9b).
import { describe, it, expect } from 'vitest';
import { PutCommand } from '@aws-sdk/lib-dynamodb';
import { client, id } from './helpers.js';
import { TABLE_NAME } from '../src/table.js';
import { createDynamoClusterStore, normaliseCluster, readClustersFile, type Cluster, type Coverage } from '../src/cluster-store.js';

const night = () => `2026-12-${String(10 + Math.floor(Math.random() * 18)).padStart(2, '0')}-${id('t')}`;
const cover = (over: Partial<Coverage> & Pick<Coverage, 'clusterId' | 'night'>): Coverage => ({
  id: id('cov'), at: '2026-12-18T16:00:00.000Z', items: { blanket: 10 }, asleep: 4, wokeForTheft: false, by: 'vol-1', ...over,
});

function freshClusters(): Cluster[] {
  // Two clusters 100 m apart, one 2 km away.
  return [
    { id: id('KA'), landmark: 'Test subway A', lat: 28.6000, lon: 77.2000, approxCount: 40, simulated: true },
    { id: id('KB'), landmark: 'Test steps B', lat: 28.6009, lon: 77.2000, approxCount: 20, simulated: true },
    { id: id('KC'), landmark: 'Test gate C', lat: 28.6180, lon: 77.2000, approxCount: 30, simulated: true },
  ];
}

describe('DynamoDB cluster store', () => {
  it('seeds clusters lazily from the seed source and lists them', async () => {
    const mine = freshClusters();
    let calls = 0;
    const store = createDynamoClusterStore(client, TABLE_NAME, { seed: async () => { calls++; return mine; } });
    const listed = (await store.listClusters()).filter((c) => mine.some((m) => m.id === c.id));
    expect(listed).toEqual([...mine].sort((a, b) => a.id.localeCompare(b.id)));
    await store.listClusters();
    expect(calls).toBe(1);
    expect(await store.getCluster(mine[0]!.id)).toEqual(mine[0]);
    expect(await store.getCluster(id('nope'))).toBeNull();
  });

  it('keeps trying the seed source until the file exists', async () => {
    const mine = freshClusters();
    let ready = false;
    const store = createDynamoClusterStore(client, TABLE_NAME, { seed: async () => (ready ? mine : null) });
    expect((await store.listClusters()).some((c) => c.id === mine[0]!.id)).toBe(false);
    ready = true;
    expect((await store.listClusters()).some((c) => c.id === mine[0]!.id)).toBe(true);
  });

  it('indexes a cluster that scripts/seed.ts wrote ({name, approxPeople}) without overwriting it', async () => {
    const cid = id('KS');
    await client.send(new PutCommand({
      TableName: TABLE_NAME,
      Item: { PK: `CLUSTER#${cid}`, SK: 'META', entity: 'cluster', id: cid, name: 'Seeded name', lat: 28.61, lon: 77.21, approxPeople: 55, label: 'Demo cluster' },
    }));
    const store = createDynamoClusterStore(client, TABLE_NAME, {
      seed: async () => [{ id: cid, landmark: 'File name', lat: 28.61, lon: 77.21, approxCount: 50, simulated: true }],
    });
    expect(await store.getCluster(cid)).toEqual({ id: cid, landmark: 'File name', lat: 28.61, lon: 77.21, approxCount: 50, simulated: true });
    expect((await store.listClusters()).find((c) => c.id === cid)).toBeDefined();
  });

  it('coverage is idempotent on coverageId and stores counts only', async () => {
    const [a] = freshClusters();
    const store = createDynamoClusterStore(client, TABLE_NAME, { seed: async () => [a!] });
    const n = night();
    const c = cover({ clusterId: a!.id, night: n, groupId: 'ngo-1' });
    const first = await store.addCoverage(c);
    expect(first).toEqual({ coverage: c, created: true });
    const retry = await store.addCoverage({ ...c, items: { blanket: 99 }, at: '2026-12-18T17:00:00.000Z' });
    expect(retry).toEqual({ coverage: c, created: false });
    const tonight = await store.coverageForNight(n);
    expect(tonight).toEqual([c]);
    expect(Object.keys(tonight[0]!).sort()).toEqual(['asleep', 'at', 'by', 'clusterId', 'groupId', 'id', 'items', 'night', 'wokeForTheft']);
  });

  it('a retried coverageId on another night is still one record', async () => {
    const [a] = freshClusters();
    const store = createDynamoClusterStore(client, TABLE_NAME, { seed: async () => [a!] });
    const c = cover({ clusterId: a!.id, night: night() });
    await store.addCoverage(c);
    const other = night();
    expect((await store.addCoverage({ ...c, night: other })).created).toBe(false);
    expect(await store.coverageForNight(other)).toEqual([]);
  });

  it('"covered within 200 m tonight" finds the cluster next door, not one 2 km away', async () => {
    const [a, b, c] = freshClusters();
    const store = createDynamoClusterStore(client, TABLE_NAME, { seed: async () => [a!, b!, c!] });
    const n = night();
    await store.addCoverage(cover({ clusterId: b!.id, night: n }));
    await store.addCoverage(cover({ clusterId: c!.id, night: n }));
    const near = await store.coveredWithin!(a!, n);
    expect(near.map((x) => x.clusterId)).toEqual([b!.id]);
    expect(near[0]!.distanceM).toBeGreaterThan(90);
    expect(near[0]!.distanceM).toBeLessThan(110);
    expect(await store.coveredWithin!(a!, night())).toEqual([]);
  });

  it('reads data/clusters.json in either shape', async () => {
    expect(normaliseCluster({ id: 'K01', name: 'AIIMS subway', lat: 28.5, lon: 77.2, approxPeople: 40, label: 'Demo cluster' }))
      .toEqual({ id: 'K01', landmark: 'AIIMS subway', lat: 28.5, lon: 77.2, approxCount: 40, simulated: true });
    expect(normaliseCluster({ id: 'bad id!', name: 'x', lat: 1, lon: 1, approxPeople: 1 })).toBeNull();
    expect(await readClustersFile('/nonexistent-dir')).toBeNull();
    const fromRepo = await readClustersFile();
    if (fromRepo) expect(fromRepo.every((c) => c.simulated && c.approxCount >= 0)).toBe(true);
  });
});
