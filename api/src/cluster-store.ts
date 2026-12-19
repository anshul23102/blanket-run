// Street clusters and per-night coverage in the BlanketRun table (DESIGN 9b).
//
//   CLUSTER#<id>   / META                        GSI1PK CLUSTERS  GSI1SK <id>
//       landmark, lat, lon, approxCount, simulated          (a landmark and a head count, never people)
//   COVER#<night>  / <clusterId>#<coverageId>
//       items (counts), asleep (count), wokeForTheft, at, by (opaque sub), groupId?   ttl 400 days
//   COVERID#<coverageId> / META                  idempotency guard -> the COVER item's key
//   SIGHT#<night>  / <clusterId>#<sightingId>
//       kind (eviction|moved|cleared), seenAt                  counts only, no identifier of who reported; ttl 30 days
//
// Privacy: counts only. No photo, no name, no phone, no description of a person.
// Clusters are seeded from data/clusters.json (if present) on first use, merged into any
// CLUSTER# items scripts/seed.ts already wrote (which use `name` / `approxPeople`).
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import type { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { GetCommand, PutCommand, QueryCommand, TransactWriteCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type { Cluster, ClusterKind, Counts } from '../../core/src/types.js';
import { haversineKm } from '../../core/src/geo.js';
import { keys, gsi, GSI1, EVENT_TTL_DAYS } from './table.js';

export type { Cluster };

export const SIGHTING_KINDS = ['eviction', 'moved', 'cleared'] as const;
export type SightingKind = (typeof SIGHTING_KINDS)[number];

/** "Something happened here": counted, never attributed. No author, no description of anyone. */
export interface Sighting {
  id: string;
  clusterId: string;
  kind: SightingKind;
  night: string;
  seenAt: string;
}
const CLUSTER_KINDS: readonly ClusterKind[] = ['street', 'hospital', 'station', 'market'];
const SIGHT_TTL_S = 30 * 86_400;
export const DELETED_USER = 'deleted-user';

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
  /** Idempotent on sighting.id. */
  addSighting(s: Sighting): Promise<{ sighting: Sighting; created: boolean }>;
  /** Sightings in the given night partitions (callers filter by time). */
  sightingsForNights(nights: string[]): Promise<Sighting[]>;
  /** "ID not required" refusal seen: one more for the night. A count and nothing else. */
  addRefusal(night: string, at: string): Promise<void>;
  refusalsForNight(night: string): Promise<number>;
  /** Replaces `by` with "deleted-user" on coverage logged by this user in the given nights. Returns how many. */
  anonymiseUser(sub: string, nights: string[]): Promise<number>;
  /** Coverage logged tonight at any cluster within `radiusKm` (default 0.2 = 200 m) of a point. */
  coveredWithin?(point: { lat: number; lon: number }, night: string, radiusKm?: number): Promise<Array<Coverage & { distanceM: number }>>;
}

export const NEARBY_KM = 0.2;
const COVER_TTL_S = EVENT_TTL_DAYS * 86_400;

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
  const kind = CLUSTER_KINDS.find((k) => k === raw.kind);
  return {
    id, landmark, lat, lon, approxCount: Math.round(count), simulated,
    ...(kind ? { kind } : {}),
    ...(raw.sensitive === true ? { sensitive: true } : {}),
  };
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
    const existing = new Map((await queryClusters()).map((c) => [c.id, c]));
    const have = new Set(existing.keys());
    // Already indexed, but the file now says what kind of place it is (or that it is sensitive): sync just those two.
    for (const c of fromFile.filter((x) => have.has(x.id))) {
      const e = existing.get(c.id)!;
      if ((e.kind ?? 'street') === (c.kind ?? 'street') && !!e.sensitive === !!c.sensitive) continue;
      await client.send(new UpdateCommand({
        TableName: table, Key: keys.cluster(c.id),
        UpdateExpression: 'SET #k = :k, #sens = :s',
        ExpressionAttributeNames: { '#k': 'kind', '#sens': 'sensitive' },
        ExpressionAttributeValues: { ':k': c.kind ?? 'street', ':s': c.sensitive === true },
      }));
    }
    for (const c of fromFile.filter((x) => !have.has(x.id))) {
      await client.send(new UpdateCommand({
        TableName: table, Key: keys.cluster(c.id),
        UpdateExpression: 'SET GSI1PK = :g1, GSI1SK = :g2, entity = :e, id = :id, landmark = if_not_exists(landmark, :l), ' +
          'lat = if_not_exists(lat, :lat), lon = if_not_exists(lon, :lon), approxCount = if_not_exists(approxCount, :n), ' +
          'simulated = if_not_exists(simulated, :s)' +
          (c.kind ? ', #k = if_not_exists(#k, :k)' : '') + (c.sensitive ? ', #sens = if_not_exists(#sens, :sens)' : ''),
        ...(c.kind || c.sensitive ? { ExpressionAttributeNames: {
          ...(c.kind ? { '#k': 'kind' } : {}), ...(c.sensitive ? { '#sens': 'sensitive' } : {}),
        } } : {}),
        ExpressionAttributeValues: {
          ...(c.kind ? { ':k': c.kind } : {}), ...(c.sensitive ? { ':sens': true } : {}),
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

  const fromSightItem = (i: Record<string, unknown>): Sighting => ({
    id: i.id as string, clusterId: i.clusterId as string, kind: i.kind as SightingKind, night: i.night as string, seenAt: i.seenAt as string,
  });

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

    async addSighting(sg) {
      const item = {
        PK: keys.sightPk(sg.night), SK: keys.coverSk(sg.clusterId, sg.id), entity: 'sighting',
        id: sg.id, clusterId: sg.clusterId, kind: sg.kind, night: sg.night, seenAt: sg.seenAt,
        ttl: Math.floor(Date.parse(sg.seenAt) / 1000) + SIGHT_TTL_S,
      };
      try {
        await client.send(new PutCommand({ TableName: table, Item: item, ConditionExpression: 'attribute_not_exists(PK)' }));
        return { sighting: sg, created: true };
      } catch (e) {
        if ((e as Error).name !== 'ConditionalCheckFailedException') throw e;
        const stored = (await client.send(new GetCommand({ TableName: table, Key: { PK: item.PK, SK: item.SK }, ConsistentRead: true }))).Item;
        return { sighting: stored ? fromSightItem(stored) : sg, created: false };
      }
    },

    async sightingsForNights(nights) {
      const out: Sighting[] = [];
      for (const n of nights) {
        const r = await client.send(new QueryCommand({
          TableName: table, KeyConditionExpression: 'PK = :p', ExpressionAttributeValues: { ':p': keys.sightPk(n) }, ConsistentRead: true,
        }));
        out.push(...(r.Items ?? []).map(fromSightItem));
      }
      return out;
    },

    async addRefusal(night, at) {
      await client.send(new UpdateCommand({
        TableName: table, Key: { PK: `REFUSE#${night}`, SK: 'COUNT' },
        UpdateExpression: 'SET entity = :e, #t = :ttl ADD #n :one',
        ExpressionAttributeNames: { '#n': 'count', '#t': 'ttl' },
        ExpressionAttributeValues: { ':e': 'refusals', ':one': 1, ':ttl': Math.floor(Date.parse(at) / 1000) + COVER_TTL_S },
      }));
    },
    async refusalsForNight(night) {
      const r = await client.send(new GetCommand({ TableName: table, Key: { PK: `REFUSE#${night}`, SK: 'COUNT' }, ConsistentRead: true }));
      return Number(r.Item?.count ?? 0);
    },

    async anonymiseUser(sub, nights) {
      let n = 0;
      for (const night of nights) {
        const r = await client.send(new QueryCommand({
          TableName: table, KeyConditionExpression: 'PK = :p', FilterExpression: '#by = :sub',
          ExpressionAttributeNames: { '#by': 'by' }, ExpressionAttributeValues: { ':p': keys.coverPk(night), ':sub': sub },
        }));
        for (const i of r.Items ?? []) {
          await client.send(new UpdateCommand({
            TableName: table, Key: { PK: i.PK, SK: i.SK }, UpdateExpression: 'SET #by = :d',
            ExpressionAttributeNames: { '#by': 'by' }, ExpressionAttributeValues: { ':d': DELETED_USER },
          }));
          n++;
        }
      }
      return n;
    },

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
  const sightings = new Map<string, Sighting>();
  const refusals = new Map<string, number>();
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
    async addSighting(sg) {
      const existing = sightings.get(sg.id);
      if (existing) return { sighting: { ...existing }, created: false };
      sightings.set(sg.id, { ...sg });
      return { sighting: { ...sg }, created: true };
    },
    async sightingsForNights(nights) { return [...sightings.values()].filter((s) => nights.includes(s.night)).map((s) => ({ ...s })); },
    async addRefusal(night) { refusals.set(night, (refusals.get(night) ?? 0) + 1); },
    async refusalsForNight(night) { return refusals.get(night) ?? 0; },
    async anonymiseUser(sub, nights) {
      let n = 0;
      for (const c of coverage.values()) if (c.by === sub && nights.includes(c.night)) { c.by = DELETED_USER; n++; }
      return n;
    },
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
