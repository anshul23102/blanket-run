// "Close the night": every morning at 09:00 IST, seal the night that just ended.
//
// A night here is a 24 h window, 09:00 IST on date N up to (not including) 09:00 IST on N+1, so every audit
// event belongs to exactly one night (the evening, the small hours, and the daytime stock intake before it).
//
// Output for night N:
//   DAILY#N / META                                 the summary + the seal (GSI1 DAILYS / N), no ttl: one small item a night
//   s3://<bucket>/nights/night=N/summary.json      the metrics and the seal
//   s3://<bucket>/nights/night=N/events.jsonl      the night's raw audit events, canonical JSON, one per line
//   s3://<bucket>/nights/night=N/district.csv      delivered units by district and item, exact (internal)
//   s3://<bucket>/nights/night=N/district-open.csv same, counts 1-4 as "<5", the rest rounded to 5, no totals (open data)
//
// Seal (research/10 section 4.3): h_0 = root of the previous closed night (or 64 zeros), h_i = SHA-256(h_{i-1} || canon(e_i)),
// root(N) = SHA-256("N|count|h_n"). Changing, dropping, adding or reordering any event of any past night changes its root
// and every later one. Nothing here holds a name, a phone number or a volunteer id: counts and opaque ids of things.
import { createHash } from 'node:crypto';
import type { Claim, ColdNight, Counts, ItemType, Shelter } from '../../core/src/types.js';
import { ITEM_TYPES } from '../../core/src/types.js';
import type { AuditEvent } from './repo.js';
import type { Snapshot } from './snapshot.js';

export const GENESIS = '0'.repeat(64);
const IST_MS = 330 * 60_000;
const DAY_MS = 86_400_000;
const HOUR = 3_600_000;
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

// ---------------------------------------------------------------- canonical JSON and the chain

/** JSON with keys sorted at every depth, so the same event always serialises to the same bytes. */
export function canonicalJson(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
  if (Array.isArray(v)) return `[${v.map((x) => (x === undefined ? 'null' : canonicalJson(x))).join(',')}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).sort().filter((k) => o[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`).join(',')}}`;
}

/** h_n of the chain over `events` (in the order given) starting from `prevRoot`. */
export function chainEvents(prevRoot: string, events: AuditEvent[]): string {
  let h = prevRoot;
  for (const ev of events) h = sha256(h + canonicalJson(ev));
  return h;
}

export interface Seal { night: string; prevRoot: string; root: string; count: number }

export function sealNight(night: string, prevRoot: string, events: AuditEvent[]): Seal {
  const h = chainEvents(prevRoot, events);
  return { night, prevRoot, root: sha256(`${night}|${events.length}|${h}`), count: events.length };
}

/** Recomputes a run of nights (oldest first). `brokenAt` is the first night whose events or link do not match. */
export function verifyChain(
  nights: Array<Seal & { events: AuditEvent[] }>, startRoot: string,
): { ok: true } | { ok: false; brokenAt: string } {
  let prev = startRoot;
  for (const n of nights) {
    if (n.prevRoot !== prev) return { ok: false, brokenAt: n.night };
    const again = sealNight(n.night, prev, n.events);
    if (again.root !== n.root || again.count !== n.count) return { ok: false, brokenAt: n.night };
    prev = n.root;
  }
  return { ok: true };
}

// ---------------------------------------------------------------- the night window

export function nightWindow(night: string): { start: Date; end: Date } {
  const start = new Date(Date.parse(`${night}T09:00:00+05:30`));
  return { start, end: new Date(start.getTime() + DAY_MS) };
}

const addDays = (date: string, d: number) => new Date(Date.parse(`${date}T00:00:00Z`) + d * DAY_MS).toISOString().slice(0, 10);
const istDateOf = (d: Date) => new Date(d.getTime() + IST_MS).toISOString().slice(0, 10);

/** The night that ended at the most recent 09:00 IST before `now`. */
export function nightToClose(now: Date): string {
  return addDays(istDateOf(new Date(now.getTime() - 9 * HOUR)), -1);
}

/** Events of the night, in a stable order (time, then canonical content). */
export function windowEvents(events: AuditEvent[], night: string): AuditEvent[] {
  const { start, end } = nightWindow(night);
  return events
    .filter((e) => { const t = Date.parse(e.at); return t >= start.getTime() && t < end.getTime(); })
    .map((e) => ({ e, k: canonicalJson(e) }))
    .sort((a, b) => (a.e.at < b.e.at ? -1 : a.e.at > b.e.at ? 1 : a.k < b.k ? -1 : a.k > b.k ? 1 : 0))
    .map((x) => x.e);
}

export const eventsJsonl = (events: AuditEvent[]): string => events.map((e) => `${canonicalJson(e)}\n`).join('');

// ---------------------------------------------------------------- district table and CSV

/** Delivered units (not over-committed) by district and item. A need not seen in this window lands under "unknown". */
export function districtTable(events: AuditEvent[], shelters: Shelter[]): Record<string, Counts> {
  const district = new Map(shelters.map((s) => [s.id, s.district]));
  const shelterOfNeed = new Map<string, string>();
  for (const e of events) if (e.type === 'need_created' && typeof e.needId === 'string' && typeof e.shelterId === 'string') shelterOfNeed.set(e.needId, e.shelterId);
  const out: Record<string, Counts> = {};
  for (const e of events) {
    if (e.type !== 'delivered' || e.overCommitted === true) continue;
    const d = district.get(shelterOfNeed.get(e.needId as string) ?? '') ?? 'unknown';
    const item = e.item as ItemType;
    (out[d] ??= {})[item] = (out[d]![item] ?? 0) + Number(e.qty ?? 0);
  }
  return out;
}

/** Open-data cell: 0 stays 0, 1 to 4 become "<5", everything else is rounded to the nearest 5. */
export function suppressCell(n: number): string {
  if (n <= 0) return '0';
  if (n < 5) return '<5';
  return String(Math.round(n / 5) * 5);
}

const csvCell = (s: string) => {
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; // a spreadsheet must not run a district name as a formula
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/**
 * One row per district, one column per item. The open variant suppresses and rounds, and publishes no
 * row or column totals, so a hidden cell cannot be recovered by subtraction.
 */
export function districtCsv(table: Record<string, Counts>, opts: { open: boolean }): string {
  const rows = Object.keys(table).sort().map((d) => [
    csvCell(d), ...ITEM_TYPES.map((i) => { const n = table[d]![i] ?? 0; return opts.open ? suppressCell(n) : String(n); }),
  ].join(','));
  return [['district', ...ITEM_TYPES].join(','), ...rows].join('\n') + '\n';
}

// ---------------------------------------------------------------- the night summary

export interface Spread { n: number; median: number | null; p90: number | null }
export interface NightSummary {
  night: string;
  window: { start: string; end: string };
  eventCount: number;
  eventsByType: Record<string, number>;
  level: ColdNight['level'] | null;
  coldWaveNight: boolean | null;
  minTempC: number | null;
  wet: boolean | null;
  needs: { created: number; metWithin24h: number; stillUnmet: number };
  claims: { claimed: number; picked: number; delivered: number; expired: number; redirected: number; overCommittedDeliveries: number; holdsExpiredShare: number | null };
  unitsDelivered: Counts;
  timings: { toFirstClaimMin: Spread; toPickupMin: Spread };
  coverage: {
    drops: number; clustersCovered: number; clustersCoveredBefore11pm: number; clustersTotal: number;
    items: Counts; asleep: number; wokeForTheftShare: number | null;
  };
  duplicates: { warnings: number; skipped: number; overridden: number; preventedShare: number | null };
  sightings: { eviction: number; moved: number; cleared: number };
  redirects: { count: number; toAnotherNeed: number };
  stockSets: number;
  /** Total units still unmet at the 21:00, 23:00 and 02:00 snapshots; null when that hour was not written. */
  unmetUnitsAt: Record<'21' | '23' | '02', number | null>;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
function spread(minutes: number[]): Spread {
  if (!minutes.length) return { n: 0, median: null, p90: null };
  const s = [...minutes].sort((a, b) => a - b);
  const q = (p: number) => {
    const pos = (s.length - 1) * p; const lo = Math.floor(pos); const hi = Math.ceil(pos);
    return round1(s[lo]! + (s[hi]! - s[lo]!) * (pos - lo));
  };
  return { n: s.length, median: q(0.5), p90: q(0.9) };
}
const share = (a: number, b: number) => (b > 0 ? a / b : null);
const sumCounts = (into: Counts, from: Counts) => {
  for (const [k, v] of Object.entries(from) as [ItemType, number | undefined][]) if (v) into[k] = (into[k] ?? 0) + v;
};

/** The phone's clock when it is plausible (not after the server saw it, not more than 6 h before), else the server's. */
function effectiveAt(e: AuditEvent): number {
  const server = Date.parse(e.at);
  const client = typeof e.clientAt === 'string' ? Date.parse(e.clientAt) : NaN;
  return Number.isFinite(client) && client <= server && client >= server - 6 * HOUR ? client : server;
}
/** Before 11 PM IST on the evening the night started (hours since noon IST below 11). */
const before11pm = (t: number) => new Date(t + IST_MS - 12 * HOUR).getUTCHours() < 11;

export function summarise(i: {
  night: string; events: AuditEvent[]; snapshots: Snapshot[]; weather: ColdNight | null; clusters: number;
}): NightSummary {
  const { events } = i;
  const w = nightWindow(i.night);
  const of = (type: string) => events.filter((e) => e.type === type);
  const eventsByType: Record<string, number> = {};
  for (const e of events) eventsByType[e.type] = (eventsByType[e.type] ?? 0) + 1;

  // needs: first moment max(delivered, received) covers every requested item
  const sorted = [...events].sort((a, b) => a.at.localeCompare(b.at));
  const needs = new Map<string, { created: number; want: Counts; delivered: Counts; received: Counts; metAt: number | null }>();
  const isMet = (n: { want: Counts; delivered: Counts; received: Counts }) =>
    (Object.entries(n.want) as [ItemType, number][]).every(([k, v]) => Math.max(n.delivered[k] ?? 0, n.received[k] ?? 0) >= v);
  for (const e of sorted) {
    const id = e.needId as string | undefined;
    if (!id) continue;
    if (e.type === 'need_created') { needs.set(id, { created: Date.parse(e.at), want: { ...(e.counts as Counts) }, delivered: {}, received: {}, metAt: null }); continue; }
    const n = needs.get(id);
    if (!n || n.metAt !== null) continue;
    if (e.type === 'delivered' && e.overCommitted !== true) n.delivered[e.item as ItemType] = (n.delivered[e.item as ItemType] ?? 0) + Number(e.qty ?? 0);
    else if (e.type === 'received') sumCounts(n.received, e.counts as Counts);
    else continue;
    if (isMet(n)) n.metAt = Date.parse(e.at);
  }
  const metWithin24h = [...needs.values()].filter((n) => n.metAt !== null && n.metAt - n.created <= 24 * HOUR).length;
  const metAny = [...needs.values()].filter((n) => n.metAt !== null).length;

  // timings
  const created = new Map(of('need_created').map((e) => [e.needId as string, Date.parse(e.at)]));
  const firstClaim = new Map<string, number>();
  const claimedAt = new Map<string, number>();
  for (const e of of('claimed')) {
    const t = Date.parse(e.at);
    claimedAt.set(e.claimId as string, t);
    const nid = e.needId as string;
    if (!firstClaim.has(nid)) firstClaim.set(nid, t);
  }
  const toFirst = [...firstClaim].flatMap(([n, t]) => (created.has(n) ? [(t - created.get(n)!) / 60_000] : []));
  const toPick = of('picked').flatMap((e) => (claimedAt.has(e.claimId as string) ? [(Date.parse(e.at) - claimedAt.get(e.claimId as string)!) / 60_000] : []));

  const delivered = of('delivered');
  const unitsDelivered: Counts = {};
  for (const e of delivered) if (e.overCommitted !== true) sumCounts(unitsDelivered, { [e.item as ItemType]: Number(e.qty ?? 0) });

  const cov = of('coverage');
  const items: Counts = {};
  for (const e of cov) sumCounts(items, (e.items as Counts) ?? {});
  const covered = new Set(cov.map((e) => e.clusterId as string));
  const coveredEarly = new Set(cov.filter((e) => before11pm(effectiveAt(e))).map((e) => e.clusterId as string));

  const warnings = of('dup_warning').length;
  const skipped = of('dup_skipped').length;
  const kinds = of('sighting');
  const redirected = of('redirected');
  const level = i.weather?.level ?? null;
  const unmetAt = (h: string) => {
    const s = i.snapshots.find((x) => x.hour === h);
    return s ? Object.values(s.unmetByItem).reduce<number>((a, v) => a + (v ?? 0), 0) : null;
  };

  return {
    night: i.night,
    window: { start: w.start.toISOString(), end: w.end.toISOString() },
    eventCount: events.length,
    eventsByType,
    level,
    coldWaveNight: level === null ? null : level === 'cold_wave' || level === 'severe_cold_wave',
    minTempC: i.weather?.minTempC ?? null,
    wet: i.weather?.wet ?? null,
    needs: { created: needs.size, metWithin24h, stillUnmet: needs.size - metAny },
    claims: {
      claimed: of('claimed').length, picked: of('picked').length, delivered: delivered.length, expired: of('expired').length,
      redirected: redirected.length, overCommittedDeliveries: delivered.filter((e) => e.overCommitted === true).length,
      holdsExpiredShare: share(of('expired').length, of('claimed').length),
    },
    unitsDelivered,
    timings: { toFirstClaimMin: spread(toFirst), toPickupMin: spread(toPick) },
    coverage: {
      drops: cov.length, clustersCovered: covered.size, clustersCoveredBefore11pm: coveredEarly.size, clustersTotal: i.clusters,
      items, asleep: cov.reduce((a, e) => a + Number(e.asleep ?? 0), 0),
      wokeForTheftShare: share(cov.filter((e) => e.wokeForTheft === true).length, cov.length),
    },
    duplicates: { warnings, skipped, overridden: of('dup_overridden').length, preventedShare: share(skipped, warnings) },
    sightings: {
      eviction: kinds.filter((e) => e.kind === 'eviction').length,
      moved: kinds.filter((e) => e.kind === 'moved').length,
      cleared: kinds.filter((e) => e.kind === 'cleared').length,
    },
    redirects: { count: redirected.length, toAnotherNeed: redirected.filter((e) => e.toNeedId != null).length },
    stockSets: of('stock_set').length,
    unmetUnitsAt: { '21': unmetAt('21'), '23': unmetAt('23'), '02': unmetAt('02') },
  };
}

// ---------------------------------------------------------------- orchestration

export interface DailyItem {
  night: string;
  windowStart: string;
  windowEnd: string;
  eventCount: number;
  root: string;
  prevRoot: string;
  /** The night whose root this one continues from; null for the first night. */
  prevNight: string | null;
  closedAt: string;
  summary: NightSummary;
}

export interface CloseNightDeps {
  /** Audit events of one IST calendar date. */
  readEvents(date: string): Promise<AuditEvent[]>;
  readSnapshots(night: string): Promise<Snapshot[]>;
  readNight(night: string): Promise<ColdNight | null>;
  clusterCount(): Promise<number>;
  /** The latest closed night before `night` (nights nobody closed are skipped over). */
  previousSeal(night: string): Promise<{ night: string; root: string } | null>;
  putDaily(item: DailyItem): Promise<void>;
  putObject(key: string, body: string, contentType: string): Promise<void>;
  shelters: Shelter[];
}

/**
 * Closes one night (default: the one that ended at the last 09:00 IST). Re-running gives the same root. The S3 objects
 * are written first and the DAILY item last: a night counts as closed only once everything else is stored.
 */
export async function closeNight(deps: CloseNightDeps, now: Date, night: string = nightToClose(now)): Promise<DailyItem> {
  const [a, b, snapshots, weather, clusters, prev] = await Promise.all([
    deps.readEvents(night), deps.readEvents(addDays(night, 1)), deps.readSnapshots(night), deps.readNight(night),
    deps.clusterCount(), deps.previousSeal(night),
  ]);
  const events = windowEvents([...a, ...b], night);
  const prevRoot = prev?.root ?? GENESIS;
  const seal = sealNight(night, prevRoot, events);
  const summary = summarise({ night, events, snapshots, weather, clusters });
  const w = nightWindow(night);
  const item: DailyItem = {
    night, windowStart: w.start.toISOString(), windowEnd: w.end.toISOString(), eventCount: events.length,
    root: seal.root, prevRoot, prevNight: prev?.night ?? null, closedAt: now.toISOString(), summary,
  };
  const table = districtTable(events, deps.shelters);
  const base = `nights/night=${night}`;
  const csv = 'text/csv; charset=utf-8';
  await deps.putObject(`${base}/events.jsonl`, eventsJsonl(events), 'application/x-ndjson');
  await deps.putObject(`${base}/district.csv`, districtCsv(table, { open: false }), csv);
  await deps.putObject(`${base}/district-open.csv`, districtCsv(table, { open: true }), csv);
  await deps.putObject(`${base}/summary.json`, JSON.stringify({ ...summary, seal: { root: seal.root, prevRoot, prevNight: item.prevNight, count: seal.count } }, null, 2), 'application/json');
  await deps.putDaily(item);
  return item;
}

// ---------------------------------------------------------------- Lambda entry (EventBridge Scheduler, 09:00 IST)

export type { Claim };
let parts: Promise<CloseNightDeps> | undefined;

export async function handler(event: { night?: string } = {}): Promise<{ night: string; root: string; eventCount: number }> {
  parts ??= (async (): Promise<CloseNightDeps> => {
    const [{ makeDocClient, TABLE_NAME }, { createRepo }, { createDynamoClusterStore }, { createNightStore }, { PutCommand, QueryCommand }, { S3Client, PutObjectCommand }, shelters] = await Promise.all([
      import('./table.js'), import('./repo.js'), import('./cluster-store.js'), import('./cold-check.js'),
      import('@aws-sdk/lib-dynamodb'), import('@aws-sdk/client-s3'),
      import('../../data/shelters.json', { with: { type: 'json' } }).then((m) => m.default as Shelter[]),
    ]);
    const bucket = process.env.ANALYTICS_BUCKET;
    if (!bucket) throw new Error('ANALYTICS_BUCKET is not set');
    const client = makeDocClient();
    const repo = createRepo(client, TABLE_NAME);
    const clusters = createDynamoClusterStore(client, TABLE_NAME);
    const nights = createNightStore(client, TABLE_NAME);
    const s3 = new S3Client({});
    return {
      shelters,
      readEvents: (d) => repo.events(d),
      readSnapshots: async (night) => (await client.send(new QueryCommand({
        TableName: TABLE_NAME, KeyConditionExpression: 'PK = :p', ExpressionAttributeValues: { ':p': `SNAP#${night}` },
      }))).Items as unknown as Snapshot[] ?? [],
      readNight: async (night) => nights.get(night),
      clusterCount: async () => (await clusters.listClusters()).length,
      previousSeal: async (night) => {
        const r = await client.send(new QueryCommand({
          TableName: TABLE_NAME, IndexName: 'GSI1', KeyConditionExpression: 'GSI1PK = :p AND GSI1SK < :n',
          ExpressionAttributeValues: { ':p': 'DAILYS', ':n': night }, ScanIndexForward: false, Limit: 1,
        }));
        const it = r.Items?.[0];
        return it ? { night: it.night as string, root: it.root as string } : null;
      },
      putDaily: async (item) => { await client.send(new PutCommand({ TableName: TABLE_NAME, Item: { PK: `DAILY#${item.night}`, SK: 'META', GSI1PK: 'DAILYS', GSI1SK: item.night, entity: 'daily', ...item } })); },
      putObject: async (Key, Body, ContentType) => { await s3.send(new PutObjectCommand({ Bucket: bucket, Key, Body, ContentType })); },
    };
  })().catch((e) => { parts = undefined; throw e; }); // a failed start is retried, not cached
  const night = event.night && /^\d{4}-\d{2}-\d{2}$/.test(event.night) ? event.night : undefined;
  const item = await closeNight(await parts, new Date(), night);
  console.log(JSON.stringify({ level: 'INFO', message: 'close-night', service: 'blanket-run-close-night', night: item.night, eventCount: item.eventCount }));
  return { night: item.night, root: item.root, eventCount: item.eventCount };
}
