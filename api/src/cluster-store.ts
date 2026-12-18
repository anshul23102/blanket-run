// Street clusters and per-night coverage in the BlanketRun table (DESIGN 9b).
//
//   CLUSTER#<id>   / META                        GSI1PK CLUSTERS  GSI1SK <id>
//       landmark, lat, lon, approxCount, simulated          (a landmark and a head count, never people)
//   COVER#<night>  / <clusterId>#<coverageId>
//       items (counts), asleep (count), wokeForTheft, at, by (opaque sub), groupId?   ttl 60 days
//   COVERID#<coverageId> / META                  idempotency guard -> the COVER item's key
//
// Privacy: counts only. No photo, no name, no phone, no description of a person.
// Clusters are seeded from data/clusters.json (if present) on first use, merged into any
// CLUSTER# items scripts/seed.ts already wrote (which use `name` / `approxPeople`).
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import type { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { GetCommand, QueryCommand, TransactWriteCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type { Counts } from '../../core/src/types.js';
import { haversineKm } from '../../core/src/geo.js';
import { keys, gsi, GSI1 } from './table.js';

/** A street cluster: a landmark and an approximate head count. Never individuals. */
export interface Cluster {
  id: string;
  landmark: string;
  lat: number;
  lon: number;
  approxCount: number;
  simulated: boolean;
}

/** "Covered tonight" at a cluster. Counts only: no photo, no name. */
export interface Coverage {
  id: string;
  clusterId: string;
  /** Night key (IST date the night started on; a night runs 12:00 -> 11:59 next day). */
  night: string;
  at: string;
  items: Counts;
  asleep: number;
  wokeForTheft: boolean;
  /** Opaque Cognito sub of the volunteer/coordinator who logged it. */
  by: string;
  /** Optional opaque id of the volunteer group / NGO. */
  groupId?: string;
}

export interface ClusterStore {
  listClusters(): Promise<Cluster[]>;
  getCluster(id: string): Promise<Cluster | null>;
  /** Idempotent on coverage.id: a retry returns the stored record with created=false. */
  addCoverage(c: Coverage): Promise<{ coverage: Coverage; created: boolean }>;
  coverageForNight(night: string): Promise<Coverage[]>;
  /** Coverage logged tonight at any cluster within `radiusKm` (default 0.2 = 200 m) of a point. */
  coveredWithin?(point: { lat: number; lon: number }, night: string, radiusKm?: number): Promise<Array<Coverage & { distanceM: number }>>;
}

export const NEARBY_KM = 0.2;
const COVER_TTL_S = 60 * 86_400;

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** Accepts the API shape and the data/clusters.json + seed.ts shape ({name, approxPeople, label}). */
export function normaliseCluster(raw: Record<string, unknown>): Cluster | null {
  const id = raw.id;
  const lat = Number(raw.lat);
  const lon = Number(raw.lon);
  const count = Number(raw.approxCount ?? raw.approxPeople);
  const landmark = raw.landmark ?? raw.name;
  if (typeof id !== 'string' || !ID_RE.test(id) || typeof landmark !== 'string' || !landmark) return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(count) || count < 0) return null;
  const simulated = typeof raw.simulated === 'boolean' ? raw.simulated : /demo|simulated/i.test(String(raw.label ?? 'demo'));
  return { id, landmark, lat, lon, approxCount: Math.round(count), simulated };
}

/** Data directory: DATA_DIR (Lambda bundle) or the repo's data/ folder. */
export function dataDir(): string {
  return process.env.DATA_DIR ?? fileURLToPath(new URL('../../data/', import.meta.url));
}

/** Reads data/clusters.json each call; null when the file is not there (yet). */
export async function readClustersFile(dir = dataDir()): Promise<Cluster[] | null> {
  const path = join(dir, 'clusters.json');
  if (!existsSync(path)) return null;
  const parsed = JSON.parse(await readFile(path, 'utf8')) as unknown;
  if (!Array.isArray(parsed)) return null;
  return parsed.map((r) => normaliseCluster(r as Record<string, unknown>)).filter((c): c is Cluster => !!c);
}

function nearby(clusters: Cluster[], coverage: Coverage[], point: { lat: number; lon: number }, radiusKm: number) {
  const byId = new Map(clusters.map((c) => [c.id, c]));
  return coverage.flatMap((c) => {
    const k = byId.get(c.clusterId);
    if (!k) return [];
    const km = haversineKm(point, k);
    return km <= radiusKm ? [{ ...c, distanceM: Math.round(km * 1000) }] : [];
  });
}

export interface DynamoClusterStoreOptions {
  /** Seed source. Default: data/clusters.json, read lazily (re-tried until the file exists). */
  seed?: () => Promise<Cluster[] | null>;
}

export function createDynamoClusterStore(client: DynamoDBDocumentClient, table: string, opts: DynamoClusterStoreOptions = {}): ClusterStore {
  const seedSource = opts.seed ?? (() => readClustersFile());
  let seeded: Promise<void> | undefined;

  const queryClusters = async (): Promise<Cluster[]> => {
    const out: Cluster[] = [];
    let ExclusiveStartKey: Record<string, unknown> | undefined;
    do {
      const r = await client.send(new QueryCommand({
        TableName: table, IndexName: GSI1, KeyConditionExpression: 'GSI1PK = :p',
        ExpressionAttributeValues: { ':p': 'CLUSTERS' }, ExclusiveStartKey,
      }));
      for (const i of r.Items ?? []) { const c = normaliseCluster(i); if (c) out.push(c); }
      ExclusiveStartKey = r.LastEvaluatedKey;
    } while (ExclusiveStartKey);
    return out;
  };

  /** Upserts the file's clusters that are not indexed yet. Merges into seed.ts items, keeps their fields. */
  const ensureSeeded = () => (seeded ??= (async () => {
    const fromFile = await seedSource();
    if (!fromFile) { seeded = undefined; return; } // file not there yet: try again next call
    const have = new Set((await queryClusters()).map((c) => c.id));
    for (const c of fromFile.filter((x) => !have.has(x.id))) {
      await client.send(new UpdateCommand({
        TableName: table, Key: keys.cluster(c.id),
        UpdateExpression: 'SET GSI1PK = :g1, GSI1SK = :g2, entity = :e, id = :id, landmark = if_not_exists(landmark, :l), ' +
          'lat = if_not_exists(lat, :lat), lon = if_not_exists(lon, :lon), approxCount = if_not_exists(approxCount, :n), ' +
          'simulated = if_not_exists(simulated, :s)',
        ExpressionAttributeValues: {
          ':g1': gsi.cluster(c.id).GSI1PK, ':g2': gsi.cluster(c.id).GSI1SK, ':e': 'cluster', ':id': c.id,
          ':l': c.landmark, ':lat': c.lat, ':lon': c.lon, ':n': c.approxCount, ':s': c.simulated,
        },
      }));
    }
  })().catch((e) => { seeded = undefined; throw e; }));

  const fromCoverItem = (i: Record<string, unknown>): Coverage => {
    const { PK: _p, SK: _s, entity: _e, ttl: _t, ...rest } = i;
    return rest as unknown as Coverage;
  };

  const coverageForNight = async (night: string): Promise<Coverage[]> => {
    const out: Coverage[] = [];
    let ExclusiveStartKey: Record<string, unknown> | undefined;
    do {
      const r = await client.send(new QueryCommand({
        TableName: table, KeyConditionExpression: 'PK = :p',
        ExpressionAttributeValues: { ':p': keys.coverPk(night) }, ConsistentRead: true, ExclusiveStartKey,
      }));
      out.push(...(r.Items ?? []).map(fromCoverItem));
      ExclusiveStartKey = r.LastEvaluatedKey;
    } while (ExclusiveStartKey);
    return out;
  };

  const store: ClusterStore = {
    async listClusters() {
      await ensureSeeded();
      return (await queryClusters()).sort((a, b) => a.id.localeCompare(b.id));
    },

    async getCluster(id) {
      await ensureSeeded();
      const r = await client.send(new GetCommand({ TableName: table, Key: keys.cluster(id) }));
      return r.Item ? normaliseCluster(r.Item) : null;
    },

    async addCoverage(c) {
      const coverKey = { PK: keys.coverPk(c.night), SK: keys.coverSk(c.clusterId, c.id) };
      const atS = Math.floor(Date.parse(c.at) / 1000);
      const item: Record<string, unknown> = {
        ...coverKey, entity: 'coverage',
        id: c.id, clusterId: c.clusterId, night: c.night, at: c.at,
        items: c.items, asleep: c.asleep, wokeForTheft: c.wokeForTheft, by: c.by,
        ...(c.groupId ? { groupId: c.groupId } : {}),
        ttl: atS + COVER_TTL_S,
      };
      try {
        await client.send(new TransactWriteCommand({
          TransactItems: [
            { Put: { TableName: table, Item: { ...keys.coverGuard(c.id), entity: 'coverage_id', coverPK: coverKey.PK, coverSK: coverKey.SK, ttl: atS + COVER_TTL_S }, ConditionExpression: 'attribute_not_exists(PK)' } },
            { Put: { TableName: table, Item: item, ConditionExpression: 'attribute_not_exists(PK)' } },
          ],
        }));
        return { coverage: fromCoverItem(item), created: true };
      } catch (e) {
        if ((e as Error).name !== 'TransactionCanceledException') throw e;
        // Retried coverageId: return what was stored first (wherever it was stored).
        const guard = (await client.send(new GetCommand({ TableName: table, Key: keys.coverGuard(c.id), ConsistentRead: true }))).Item;
        if (!guard) throw e; // a conflict, not a duplicate: let the caller retry
        const stored = (await client.send(new GetCommand({
          TableName: table, Key: { PK: guard.coverPK as string, SK: guard.coverSK as string }, ConsistentRead: true,
        }))).Item;
        if (!stored) throw e;
        return { coverage: fromCoverItem(stored), created: false };
      }
    },

    coverageForNight,

    async coveredWithin(point, night, radiusKm = NEARBY_KM) {
      const [clusters, coverage] = await Promise.all([store.listClusters(), coverageForNight(night)]);
      return nearby(clusters, coverage, point, radiusKm);
    },
  };
  return store;
}

/** Dev/test store with the same behaviour, kept in memory. */
export function createMemoryClusterStore(clusters: Cluster[]): ClusterStore {
  const list = clusters.map((c) => ({ ...c }));
  const coverage = new Map<string, Coverage>();
  const store: ClusterStore = {
    async listClusters() { return list.map((c) => ({ ...c })); },
    async getCluster(id) { const c = list.find((x) => x.id === id); return c ? { ...c } : null; },
    async addCoverage(c) {
      const existing = coverage.get(c.id);
      if (existing) return { coverage: structuredClone(existing), created: false };
      coverage.set(c.id, structuredClone(c));
      return { coverage: structuredClone(c), created: true };
    },
    async coverageForNight(night) { return [...coverage.values()].filter((c) => c.night === night).map((c) => structuredClone(c)); },
    async coveredWithin(point, night, radiusKm = NEARBY_KM) {
      return nearby(list, await store.coverageForNight(night), point, radiusKm);
    },
  };
  return store;
}

/** Demo street clusters used when data/clusters.json is absent (illustrative counts). Labelled simulated. */
export const DEMO_CLUSTERS: Cluster[] = [
  { id: 'K1', landmark: 'AIIMS subway', lat: 28.5672, lon: 77.2100, approxCount: 40, simulated: true },
  { id: 'K2', landmark: 'Jama Masjid steps', lat: 28.6507, lon: 77.2334, approxCount: 60, simulated: true },
  { id: 'K3', landmark: 'Hanuman Mandir, Yamuna Bazaar', lat: 28.6620, lon: 77.2380, approxCount: 50, simulated: true },
  { id: 'K4', landmark: 'Nizamuddin Dargah lane', lat: 28.5913, lon: 77.2425, approxCount: 35, simulated: true },
  { id: 'K5', landmark: 'Kashmere Gate ISBT', lat: 28.6675, lon: 77.2280, approxCount: 30, simulated: true },
  { id: 'K6', landmark: 'New Delhi station, Paharganj side', lat: 28.6427, lon: 77.2195, approxCount: 45, simulated: true },
];
