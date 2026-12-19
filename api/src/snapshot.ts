// Hourly unmet-need snapshot (written by the cold-check Lambda, which already runs every hour).
//
// `remaining` on a need is overwritten in place, so "how much was still unmet at 9 PM versus 2 AM" cannot be
// worked out afterwards. One small item per night-hour keeps that history:
//
//   SNAP#<night> / <HH>      HH is the IST hour ("21", "00", ...); the same hour written twice overwrites.
//
// Counts only: units by item and district, how many needs and claims, how many clusters are covered.
// No volunteer ids, no names. ttl 400 days (see EVENT_TTL_DAYS).
import { PutCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { Claim, ColdNight, Counts, ItemType, Shelter, Stock } from '../../core/src/types.js';
import type { NeedRecord, Repo } from './repo.js';
import type { ClusterStore } from './cluster-store.js';
import { EVENT_TTL_DAYS } from './table.js';
import { nightKey } from './night.js';

export { EVENT_TTL_DAYS };

export interface Snapshot {
  night: string;
  /** IST hour, two digits. */
  hour: string;
  at: string;
  level: ColdNight['level'];
  /** Units still needed that nobody is bringing yet. */
  unmetByItem: Counts;
  unmetByDistrict: Record<string, Counts>;
  /** Units held or picked, on the way. */
  enRouteByItem: Counts;
  stockByItem: Counts;
  openNeeds: number;
  /** Needs waiting for a coordinator's review (counts far above the shelter's capacity). */
  needsFlagged: number;
  activeClaims: number;
  claimsHeld: number;
  clustersCovered: number;
  clustersTotal: number;
}

const add = (into: Counts, from: Counts) => {
  for (const [k, v] of Object.entries(from) as [ItemType, number | undefined][]) if (v) into[k] = (into[k] ?? 0) + v;
};
const IST_MS = 330 * 60_000;

export function buildSnapshot(i: {
  now: Date; night: ColdNight; shelters: Shelter[]; needs: NeedRecord[]; claims: Claim[]; stock: Stock[];
  clusters: number; clustersCovered: number;
}): Snapshot {
  const district = new Map(i.shelters.map((s) => [s.id, s.district]));
  const unmetByItem: Counts = {};
  const unmetByDistrict: Record<string, Counts> = {};
  for (const n of i.needs) {
    add(unmetByItem, n.remaining);
    const d = district.get(n.shelterId) ?? 'unknown';
    add((unmetByDistrict[d] ??= {}), n.remaining);
  }
  const enRouteByItem: Counts = {};
  for (const c of i.claims) enRouteByItem[c.item] = (enRouteByItem[c.item] ?? 0) + c.qty;
  const stockByItem: Counts = {};
  for (const s of i.stock) add(stockByItem, s.available);
  return {
    night: nightKey(i.now),
    hour: new Date(i.now.getTime() + IST_MS).toISOString().slice(11, 13),
    at: i.now.toISOString(),
    level: i.night.level,
    unmetByItem, unmetByDistrict, enRouteByItem, stockByItem,
    openNeeds: i.needs.length,
    needsFlagged: i.needs.filter((n) => n.needsReview).length,
    activeClaims: i.claims.length,
    claimsHeld: i.claims.filter((c) => c.status === 'held').length,
    clustersCovered: i.clustersCovered,
    clustersTotal: i.clusters,
  };
}

export async function writeSnapshot(client: DynamoDBDocumentClient, table: string, s: Snapshot): Promise<void> {
  await client.send(new PutCommand({
    TableName: table,
    Item: {
      PK: `SNAP#${s.night}`, SK: s.hour, entity: 'snapshot', ...s,
      ttl: Math.floor(Date.parse(s.at) / 1000) + EVENT_TTL_DAYS * 86_400,
    },
  }));
}

type SnapRepo = Pick<Repo, 'listOpenNeeds' | 'listStock'> & { listActiveClaims?: () => Promise<Claim[]> };

/** Reads the live state and writes one snapshot. Returns false (never throws): a snapshot must not break the weather job. */
export async function runHourlySnapshot(d: {
  repo: SnapRepo; shelters: Shelter[]; clusters: Pick<ClusterStore, 'listClusters' | 'coverageForNight'>;
  night: ColdNight; now: Date; write: (s: Snapshot) => Promise<void>;
}): Promise<boolean> {
  try {
    const [needs, stock, claims, clusters, coverage] = await Promise.all([
      d.repo.listOpenNeeds(), d.repo.listStock(), d.repo.listActiveClaims?.() ?? Promise.resolve([] as Claim[]),
      d.clusters.listClusters(), d.clusters.coverageForNight(nightKey(d.now)),
    ]);
    const known = new Set(clusters.map((c) => c.id));
    const covered = new Set(coverage.filter((c) => known.has(c.clusterId)).map((c) => c.clusterId));
    await d.write(buildSnapshot({ now: d.now, night: d.night, shelters: d.shelters, needs, claims, stock, clusters: clusters.length, clustersCovered: covered.size }));
    return true;
  } catch {
    return false;
  }
}
