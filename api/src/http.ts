// One Lambda handler for the whole HTTP API (API Gateway HTTP API, payload v2).
//
// Routes (roles are Cognito groups; see auth.ts):
//   GET  /board                        coordinator           night, needs, stock, runs, activeClaims, outcome metrics
//   GET  /runs?lat=&lon=               volunteer             ranked runs (core rankRuns)
//   POST /claims                       volunteer             atomic claim; 409 {reason} on failure
//   POST /claims/{id}/picked           volunteer             markPicked
//   POST /claims/{id}/delivered        volunteer             deliver
//   POST /needs                        shelter, coordinator  upsertNeed (counts + flags)
//   POST /needs/{id}/confirm           shelter               confirmByShelter
//   POST /needs/{id}/close             shelter (own need); coordinator only with a reason
//   POST /stock/{pointId}              coordinator, point    putStock
//   GET  /tokens/{code}                public                token card -> shelter page
//   GET  /night                        public                tonight's ColdNight
//   GET  /weather                      public                live Delhi conditions: temperature, feels-like, humidity, wind, air quality
//   GET  /clusters                     volunteer, coordinator street clusters + tonight's coverage (DESIGN 9b)
//   POST /clusters/{id}/coverage       volunteer, coordinator log "covered tonight" (quiet mode)
//   POST /clusters/{id}/sighting       volunteer, coordinator "eviction / moved / cleared seen here" (counts only)
//   GET  /feeds/current                any signed-in role    official SACHET alerts, DUSIB occupancy, air quality
//   GET  /rescue-vans                  any signed-in role    DUSIB rescue-van directory (hand-entered, see data/rescue-vans.json)
//   POST /refusals                     volunteer, shelter, coordinator   "ID not required" refusal log (a count per night)
//   DELETE /me                         volunteer, shelter, coordinator   "delete my data" (claims anonymised)
//
// Privacy: bodies are validated with strict zod schemas, so a name, phone number or photo
// field is rejected rather than stored. Logs carry method, route template, status and timing
// only: never bodies, headers, IPs, user ids or path ids.
import { createHash, randomUUID } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
// `import * as z` (not `{ z }`) lets esbuild drop zod's 64 unused locale files from the Lambda bundle.
import * as z from 'zod';
import type { Claim, CollectionPoint, ColdNight, Counts, ItemType, Need, Shelter, Stock } from '../../core/src/types.js';
import { ITEM_TYPES, MAX_SERVINGS_QTY, maxClaimQty } from '../../core/src/types.js';
import { haversineKm } from '../../core/src/geo.js';
import { blurCluster } from '../../core/src/privacy.js';
import { overCapacity } from '../../core/src/capacity.js';
import { priority, rankRuns, type Run, type RunFlags } from '../../core/src/rank.js';
import type { Repo, NeedRecord, AuditEvent } from './repo.js';
import { principalFrom, hasAnyRole, type Principal, type Role } from './auth.js';
import { Logger } from '@aws-lambda-powertools/logger';
import { type Cluster, type Coverage, type ClusterStore, type Sighting, SIGHTING_KINDS, NEARBY_KM } from './cluster-store.js';
import type { Snapshot } from './snapshot.js';
import { EMPTY_FEEDS, type FeedReader, type FeedsCurrent, type LiveConditions } from './feeds/reader.js';
import { nightKey } from './night.js';
import { lazy } from './lazy.js';
import { tokenForShelter, normaliseToken, createTokenResolver, createDynamoTokenStore, loadTokenKey, type TokenStore } from './tokens.js';

export { type Cluster, type Coverage, type ClusterStore, createMemoryClusterStore, DEMO_CLUSTERS } from './cluster-store.js';
export { nightKey, simulatedNight, createGetNight } from './night.js';
export { tokenForShelter } from './tokens.js';

/** Most claims one volunteer may hold at once (held or picked), enforced inside the claim transaction. */
export const MAX_ACTIVE_CLAIMS = 3;
/** What one person can carry: 50 pieces or packs, 200 servings of tea or food (core maxClaimQty). */
export { MAX_CLAIM_QTY, MAX_SERVINGS_QTY, maxClaimQty } from '../../core/src/types.js';

// ---------------------------------------------------------------- types

export interface Log {
  info(msg: string, extra?: Record<string, unknown>): void;
  warn(msg: string, extra?: Record<string, unknown>): void;
  error(msg: string, extra?: Record<string, unknown>): void;
}

/** Optional repo extension: a direct index of live claims (falls back to the audit log). */
type BoardRepo = Repo & { listActiveClaims?: () => Promise<Claim[]> };

export interface Deps {
  repo: BoardRepo;
  shelters: Shelter[];
  points: CollectionPoint[];
  clusters: ClusterStore;
  getNight(now: Date): Promise<ColdNight>;
  now?: () => Date;
  logger?: Log;
  /** Revoked token cards (default: none revoked). */
  tokens?: TokenStore;
  /** In-container read cache for open needs, stock and the audit window (ms; 0/unset = off). */
  cacheMs?: number;
  /** Official feeds (SACHET, DUSIB occupancy, air). Absent = empty. */
  feeds?: FeedReader;
  /** data/rescue-vans.json, served as is ({ _meta, vans }). */
  rescueVans?: { vans: unknown[]; [k: string]: unknown };
  /** Hourly unmet-need snapshots of a night (for the board's 9 PM / 11 PM comparison). Absent = none. */
  snapshots?: (night: string) => Promise<Snapshot[]>;
}

type Handler = (event: APIGatewayProxyEventV2) => Promise<APIGatewayProxyStructuredResultV2>;

// ---------------------------------------------------------------- time helpers

const IST_OFFSET_MS = 330 * 60_000;
const HOUR = 3_600_000;
const istDate = (d: Date) => new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
/** Before 11 PM IST on the evening the night started. */
const before11pm = (at: Date) => new Date(at.getTime() + IST_OFFSET_MS - 12 * HOUR).getUTCHours() < 11;

// ---------------------------------------------------------------- validation

const idStr = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
/** The phone's clock, for actions taken offline. */
const clientAtStr = z.iso.datetime({ offset: true });
const count = z.number().int().min(0).max(10_000);
const countsSchema = z.strictObject(
  Object.fromEntries(ITEM_TYPES.map((t) => [t, count.optional()])) as Record<ItemType, z.ZodOptional<typeof count>>,
);
const hasSome = (c: Counts) => Object.values(c).some((v) => (v ?? 0) > 0);
const nonEmptyCounts = countsSchema.refine(hasSome, { message: 'at least one item count must be above 0' });

const schemas = {
  claim: z.strictObject({
    claimId: idStr, pointId: idStr, needId: idStr,
    item: z.enum(ITEM_TYPES as [ItemType, ...ItemType[]]),
    qty: z.number().int().min(1).max(MAX_SERVINGS_QTY),
    clientAt: clientAtStr.optional(),
  }).refine((c) => c.qty <= maxClaimQty(c.item), { path: ['qty'], message: 'qty is above the most one claim of this item may take' }),
  need: z.strictObject({
    id: idStr.optional(),
    shelterId: idStr,
    counts: nonEmptyCounts,
    flags: z.strictObject({
      womenChildren: z.boolean(), elderly: z.boolean(), wetNight: z.boolean(),
      womanVolunteer: z.boolean().optional(), washShelterBlankets: z.boolean().optional(),
    }),
    peopleTonight: z.number().int().min(0).max(5000),
    source: z.enum(['app', 'token']).default('app'),
  }),
  confirm: z.strictObject({ received: countsSchema }),
  close: z.strictObject({ reason: z.string().trim().min(1).max(200).optional() }),
  stock: z.strictObject({ counts: countsSchema }),
  coverage: z.strictObject({
    coverageId: idStr.optional(),
    groupId: idStr.optional(),
    items: nonEmptyCounts,
    asleep: z.number().int().min(0).max(1000),
    wokeForTheft: z.boolean(),
    /** false = the volunteer saw the 200 m warning and skipped; true = saw it and went ahead; absent = older client. */
    proceed: z.boolean().optional(),
    clientAt: clientAtStr.optional(),
  }),
  refusal: z.strictObject({ shelterId: idStr.optional() }),
  sighting: z.strictObject({ kind: z.enum(SIGHTING_KINDS), clientAt: clientAtStr.optional() }),
  runsQuery: z.object({
    lat: z.coerce.number().min(-90).max(90).optional(),
    lon: z.coerce.number().min(-180).max(180).optional(),
  }).refine((q) => (q.lat === undefined) === (q.lon === undefined), { message: 'lat and lon go together' }),
  empty: z.strictObject({}),
};

// ---------------------------------------------------------------- errors and responses

class HttpError extends Error {
  constructor(
    readonly status: number, readonly code: string, readonly extra: Record<string, unknown> = {},
    readonly headers: Record<string, string> = {},
  ) { super(code); }
}
const bad = (code: string, extra?: Record<string, unknown>) => new HttpError(400, code, extra);
const forbidden = () => new HttpError(403, 'forbidden');
const notFound = (what = 'not_found') => new HttpError(404, what);

function json(status: number, body: unknown, extraHeaders: Record<string, string> = {}): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode: status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...extraHeaders },
    body: JSON.stringify(body),
  };
}

const GZIP_MIN_BYTES = 1024;

/** HTTP APIs do not compress, so do it here when the client accepts gzip. */
function maybeGzip(res: APIGatewayProxyStructuredResultV2, acceptEncoding: string | undefined): APIGatewayProxyStructuredResultV2 {
  if (!acceptEncoding || !/\bgzip\b/i.test(acceptEncoding) || !res.body || res.isBase64Encoded) return res;
  if (Buffer.byteLength(res.body) < GZIP_MIN_BYTES) return res;
  return {
    ...res,
    isBase64Encoded: true,
    body: gzipSync(res.body).toString('base64'),
    headers: { ...res.headers, 'content-encoding': 'gzip', vary: 'accept-encoding' },
  };
}

const etagOf = (body: string) => `W/"${createHash('sha1').update(body).digest('hex').slice(0, 20)}"`;

const TRANSIENT_AWS = new Set([
  'TransactionConflictException', 'TransactionInProgressException', 'ProvisionedThroughputExceededException',
  'ThrottlingException', 'RequestLimitExceeded', 'TimeoutError', 'RequestTimeout', 'AbortError',
]);
const TRANSIENT_CANCEL = new Set(['TransactionConflict', 'ThrottlingError', 'ProvisionedThroughputExceeded']);

/** Maps repo errors (matched by name, so no class identity issues across bundles). */
function toHttp(e: unknown): HttpError | null {
  if (e instanceof HttpError) return e;
  if (e instanceof z.ZodError) {
    return bad('invalid_request', { issues: e.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) });
  }
  const name = (e as Error)?.name;
  if (name === 'Forbidden') return forbidden();
  if (name === 'NotFound') return notFound();
  if (name === 'Conflict') return new HttpError(409, 'conflict');
  // The claim time budget ran out under contention: retry shortly, never "no stock".
  if (name === 'Retryable') return new HttpError(503, 'busy', {}, { 'retry-after': '1' });
  if (name === 'RangeError') return bad('invalid_request');
  // DynamoDB pushing back (write conflict on a hot item, throttling) or a socket timeout: nothing was applied, so
  // the client may retry. 503 + Retry-After is what the web outbox already backs off on; a 500 would look like a bug.
  if (name && TRANSIENT_AWS.has(name)) return new HttpError(503, 'busy', {}, { 'retry-after': '1' });
  if (name === 'TransactionCanceledException') {
    const rs = (e as { CancellationReasons?: Array<{ Code?: string }> }).CancellationReasons ?? [];
    if (rs.length && rs.every((r) => !r?.Code || r.Code === 'None' || TRANSIENT_CANCEL.has(r.Code))) {
      return new HttpError(503, 'busy', {}, { 'retry-after': '1' });
    }
  }
  return null;
}

// ---------------------------------------------------------------- routing

interface Ctx {
  deps: Deps;
  now: Date;
  who: Principal | null;
  params: Record<string, string>;
  query: Record<string, string | undefined>;
  body: () => unknown;
  header: (name: string) => string | undefined;
}
interface Route {
  method: 'GET' | 'POST' | 'DELETE';
  path: string;
  roles: readonly Role[] | 'public';
  run: (c: Ctx) => Promise<[number, unknown]>;
  /** Answer If-None-Match with 304 and send an ETag (read routes that every client polls). */
  etag?: boolean;
}

const MAX_BODY = 16 * 1024;

function parseBody(event: APIGatewayProxyEventV2): unknown {
  if (!event.body) return {};
  const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
  if (raw.length > MAX_BODY) throw new HttpError(413, 'body_too_large');
  if (!raw.trim()) return {};
  try { return JSON.parse(raw); } catch { throw bad('invalid_json'); }
}

function match(template: string, path: string): Record<string, string> | null {
  const t = template.split('/').filter(Boolean);
  const p = path.split('/').filter(Boolean);
  if (t.length !== p.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < t.length; i++) {
    const seg = t[i]!;
    if (seg.startsWith('{')) {
      let v: string;
      try { v = decodeURIComponent(p[i]!); } catch { v = p[i]!; }
      params[seg.slice(1, -1)] = v;
    } else if (seg !== p[i]) return null;
  }
  return params;
}

const routes: Route[] = [
  { method: 'GET', path: '/night', roles: 'public', run: async ({ deps, now }) => [200, await deps.getNight(now)] },
  { method: 'GET', path: '/weather', roles: 'public', run: liveWeather },
  { method: 'GET', path: '/board', roles: ['coordinator'], run: board, etag: true },
  { method: 'GET', path: '/runs', roles: ['volunteer'], run: runs, etag: true },
  { method: 'GET', path: '/claims/mine', roles: ['volunteer'], run: myClaims },
  { method: 'GET', path: '/vol/{id}/events', roles: ['volunteer'], run: volEvents },
  { method: 'GET', path: '/shelters/{id}/view', roles: ['shelter', 'coordinator'], run: shelterView },
  { method: 'GET', path: '/coverage', roles: ['volunteer', 'coordinator'], run: coverageList },
  { method: 'POST', path: '/claims', roles: ['volunteer'], run: claim },
  { method: 'POST', path: '/claims/{id}/picked', roles: ['volunteer'], run: picked },
  { method: 'POST', path: '/claims/{id}/delivered', roles: ['volunteer'], run: delivered },
  { method: 'POST', path: '/needs', roles: ['shelter', 'coordinator'], run: postNeed },
  { method: 'POST', path: '/needs/{id}/confirm', roles: ['shelter'], run: confirmNeed },
  { method: 'POST', path: '/needs/{id}/close', roles: ['shelter', 'coordinator'], run: closeNeed },
  { method: 'POST', path: '/needs/{id}/approve', roles: ['coordinator'], run: approveNeed },
  { method: 'POST', path: '/stock/{pointId}', roles: ['coordinator', 'point'], run: postStock },
  { method: 'GET', path: '/tokens/{code}', roles: 'public', run: resolveToken },
  { method: 'GET', path: '/tokens', roles: ['coordinator'], run: listTokens },
  { method: 'GET', path: '/clusters', roles: ['volunteer', 'coordinator'], run: listClusters },
  { method: 'POST', path: '/clusters/{id}/coverage', roles: ['volunteer', 'coordinator'], run: postCoverage },
  { method: 'POST', path: '/clusters/{id}/sighting', roles: ['volunteer', 'coordinator'], run: postSighting },
  { method: 'POST', path: '/refusals', roles: ['volunteer', 'shelter', 'coordinator'], run: postRefusal },
  { method: 'GET', path: '/feeds/current', roles: ['volunteer', 'shelter', 'point', 'coordinator'], run: feedsCurrent },
  { method: 'GET', path: '/rescue-vans', roles: ['volunteer', 'shelter', 'point', 'coordinator'], run: rescueVans },
  { method: 'DELETE', path: '/me', roles: ['volunteer', 'shelter', 'coordinator'], run: deleteMe },
];

export function createHandler(deps: Deps): Handler {
  const log = deps.logger ?? consoleLog();
  return async (event) => {
    const started = Date.now();
    const method = (event.requestContext?.http?.method ?? 'GET').toUpperCase();
    const path = (event.rawPath || '/').replace(/\/+$/, '') || '/';
    let routeKey = 'unmatched';
    let res: APIGatewayProxyStructuredResultV2;
    try {
      const candidates = routes
        .map((r) => ({ r, params: match(r.path, path) }))
        .filter((x): x is { r: Route; params: Record<string, string> } => x.params !== null);
      if (!candidates.length) throw notFound();
      const hit = candidates.find((x) => x.r.method === method);
      if (!hit) throw new HttpError(405, 'method_not_allowed');
      const { r, params } = hit;
      routeKey = `${r.method} ${r.path}`;

      const who = principalFrom(event);
      if (r.roles !== 'public') {
        if (!who) throw new HttpError(401, 'unauthorized');
        if (!hasAnyRole(who, r.roles)) throw forbidden();
      }
      for (const [k, v] of Object.entries(params)) if (k !== 'code' && !idStr.safeParse(v).success) throw bad(`invalid_${k}`);

      let parsed: unknown;
      let didParse = false;
      const ctx: Ctx = {
        deps, now: deps.now?.() ?? new Date(), who, params,
        query: (event.queryStringParameters ?? {}) as Record<string, string | undefined>,
        body: () => { if (!didParse) { parsed = parseBody(event); didParse = true; } return parsed; },
        header: (name) => lowerHeaders(event.headers)[name],
      };
      const [status, body] = await r.run(ctx);
      if (r.method === 'POST' && status < 400) invalidateCache(deps);
      res = json(status, body);
      if (r.etag && status === 200) {
        const tag = etagOf(res.body!);
        const inm = ctx.header('if-none-match');
        res = inm && inm.split(',').some((t) => t.trim() === tag)
          ? { statusCode: 304, headers: { etag: tag, 'cache-control': 'private, no-cache' }, body: '' }
          : { ...res, headers: { ...res.headers, etag: tag, 'cache-control': 'private, no-cache' } };
      }
    } catch (e) {
      const h = toHttp(e);
      if (h) {
        res = json(h.status, { error: h.code, ...h.extra }, h.headers);
      } else {
        // Error name and AWS status only: messages can echo ids or request values.
        log.error('unhandled error', { route: routeKey, errorName: (e as Error)?.name ?? 'unknown', awsStatus: (e as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode });
        res = json(500, { error: 'internal' });
      }
    }
    log.info('request', { method, route: routeKey, status: res.statusCode, ms: Date.now() - started, requestId: event.requestContext?.requestId });
    return maybeGzip(res, lowerHeaders(event.headers)['accept-encoding']);
  };
}

// ---------------------------------------------------------------- shared helpers

function lowerHeaders(h: APIGatewayProxyEventV2['headers'] | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(h ?? {})) if (typeof v === 'string') out[k.toLowerCase()] = v;
  return out;
}

// Short in-container cache of the shared reads (open needs + stock, and the audit window).
// Stale reads are safe: every claim is guarded by DynamoDB conditions, never by what the board showed.
interface Slot<T> { at: number; value: Promise<T> }
interface ReadCache { open?: Slot<[NeedRecord[], Stock[]]>; events?: Slot<AuditEvent[]>; feeds?: Slot<FeedsCurrent>; weather?: Slot<LiveConditions> }
const caches = new WeakMap<Deps, ReadCache>();

function invalidateCache(deps: Deps) { caches.delete(deps); }

function cachedRead<K extends keyof ReadCache, T>(deps: Deps, slot: K, now: Date, load: () => Promise<T>): Promise<T> {
  const ttl = deps.cacheMs ?? 0;
  if (ttl <= 0) return load();
  const cache = caches.get(deps) ?? {};
  caches.set(deps, cache);
  const hit = cache[slot] as Slot<T> | undefined;
  const t = now.getTime();
  if (hit && t >= hit.at && t - hit.at < ttl) return hit.value;
  const value = load();
  (cache as Record<string, Slot<T>>)[slot] = { at: t, value };
  value.catch(() => { if ((cache as Record<string, Slot<T>>)[slot]?.value === value) delete (cache as Record<string, unknown>)[slot]; });
  return value;
}

// The shelter list is static per container: index it once per Deps, not on every call (a request builds it several times).
const shelterIdx = new WeakMap<Deps, { list: Shelter[]; map: Map<string, Shelter> }>();
function shelterIndex(deps: Deps): Map<string, Shelter> {
  const hit = shelterIdx.get(deps);
  if (hit && hit.list === deps.shelters && hit.map.size === deps.shelters.length) return hit.map;
  const map = new Map(deps.shelters.map((s) => [s.id, s]));
  shelterIdx.set(deps, { list: deps.shelters, map });
  return map;
}

const ownsShelter = (who: Principal | null, shelterId: string) =>
  !!who && who.roles.includes('shelter') && who.shelterId === shelterId;

async function needOr404(deps: Deps, id: string): Promise<NeedRecord> {
  const n = await deps.repo.getNeed(id);
  if (!n) throw notFound('need_not_found');
  return n;
}

function publicShelter(s: Shelter) {
  return { id: s.id, name: s.name, district: s.district, purpose: s.purpose, capacity: s.capacity, lat: s.lat, lon: s.lon, locationKnown: s.locationKnown };
}

function runFlags(n: Need | undefined): RunFlags {
  const f = n?.flags;
  return {
    womenChildren: f?.womenChildren === true, elderly: f?.elderly === true, wetNight: f?.wetNight === true,
    womanVolunteer: f?.womanVolunteer === true, washShelterBlankets: f?.washShelterBlankets === true,
  };
}

function decorateRuns(deps: Deps, list: Run[], needs: Need[] = []) {
  const sh = shelterIndex(deps);
  const pt = new Map(deps.points.map((p) => [p.id, p]));
  const byNeed = new Map(needs.map((n) => [n.id, n]));
  return list.map((r) => ({
    ...r, flags: runFlags(byNeed.get(r.needId)),
    shelterName: sh.get(r.shelterId)?.name ?? null, pointName: pt.get(r.pointId)?.name ?? null,
  }));
}

/** Open needs + stock, shared by /board, /runs and /tokens through the short in-container cache. */
function openAndStock(deps: Deps, now: Date) {
  return cachedRead(deps, 'open', now, () => Promise.all([deps.repo.listOpenNeeds(), deps.repo.listStock()]));
}

async function computeRuns(deps: Deps, now: Date, night: ColdNight, from?: { lat: number; lon: number }) {
  const [needs, stock] = await openAndStock(deps, now);
  // A need above what its shelter can plausibly use waits for a coordinator before volunteers see it.
  const ranked = rankRuns(needs.filter((n) => !n.needsReview), shelterIndex(deps), stock, deps.points, night, from);
  return { needs, stock, runs: ranked };
}

/** Audit log of the last two IST days: enough to cover tonight and a 24 h window. */
async function recentEvents(deps: Deps, now: Date): Promise<AuditEvent[]> {
  const days = [istDate(new Date(now.getTime() - 24 * HOUR)), istDate(now)];
  return cachedRead(deps, 'events', now, async () => {
    const lists = await Promise.all([...new Set(days)].map((d) => deps.repo.events(d)));
    return lists.flat();
  });
}

async function activeClaims(deps: Deps, events: AuditEvent[]): Promise<Claim[]> {
  if (deps.repo.listActiveClaims) return deps.repo.listActiveClaims();
  const ids = [...new Set(events.filter((e) => e.type === 'claimed' && typeof e.claimId === 'string').map((e) => e.claimId as string))];
  const claims = await Promise.all(ids.map((id) => deps.repo.getClaim(id)));
  return claims.filter((c): c is Claim => !!c && (c.status === 'held' || c.status === 'picked'));
}

/**
 * Shelter requests met within 24 h: of the needs created in the audit window, how many had
 * every requested item delivered (by volunteers, or confirmed received by the shelter)
 * within 24 h of the request.
 */
function needsMetWithin24h(events: AuditEvent[]): { met: number; total: number } {
  const sorted = [...events].sort((a, b) => a.at.localeCompare(b.at));
  const needs = new Map<string, { created: number; want: Counts; delivered: Counts; received: Counts; metAt: number | null }>();
  const isMet = (n: { want: Counts; delivered: Counts; received: Counts }) =>
    (Object.entries(n.want) as [ItemType, number][]).every(([k, v]) => Math.max(n.delivered[k] ?? 0, n.received[k] ?? 0) >= v);
  for (const e of sorted) {
    const id = e.needId as string | undefined;
    if (!id) continue;
    if (e.type === 'need_created') {
      needs.set(id, { created: Date.parse(e.at), want: { ...(e.counts as Counts) }, delivered: {}, received: {}, metAt: null });
      continue;
    }
    const n = needs.get(id);
    if (!n || n.metAt !== null) continue;
    if (e.type === 'delivered' && !e.overCommitted) {
      const item = e.item as ItemType;
      n.delivered[item] = (n.delivered[item] ?? 0) + Number(e.qty ?? 0);
    } else if (e.type === 'received') {
      for (const [k, v] of Object.entries(e.counts as Counts)) n.received[k as ItemType] = (n.received[k as ItemType] ?? 0) + (v ?? 0);
    } else continue;
    if (isMet(n)) n.metAt = Date.parse(e.at);
  }
  let met = 0;
  for (const n of needs.values()) if (n.metAt !== null && n.metAt - n.created <= 24 * HOUR) met++;
  return { met, total: needs.size };
}

function coverageSummary(list: Coverage[]) {
  if (!list.length) return null;
  const items: Counts = {};
  for (const c of list) for (const [k, v] of Object.entries(c.items)) items[k as ItemType] = (items[k as ItemType] ?? 0) + (v ?? 0);
  return {
    items,
    asleep: list.reduce((a, c) => a + c.asleep, 0),
    drops: list.length,
    lastAt: list.map((c) => c.at).sort().at(-1)!,
    wokeForTheft: list.some((c) => c.wokeForTheft),
  };
}


/** Feed snapshot, cached like the other shared reads; a failing feed read never breaks a page. */
async function currentFeeds(deps: Deps, now: Date): Promise<FeedsCurrent> {
  if (!deps.feeds) return EMPTY_FEEDS;
  const feeds = deps.feeds;
  try { return await cachedRead(deps, 'feeds', now, () => feeds.current(now)); } catch { return EMPTY_FEEDS; }
}

/** A sighting fades from view after this long. */
export const SIGHTING_FADE_MS = 18 * HOUR;
const hhmm = (iso: string) => new Date(Date.parse(iso) + IST_OFFSET_MS).toISOString().slice(11, 16);

async function liveSightings(deps: Deps, now: Date): Promise<Sighting[]> {
  const nights = [...new Set([nightKey(now), nightKey(new Date(now.getTime() - 24 * HOUR))])];
  const t = now.getTime();
  return (await deps.clusters.sightingsForNights(nights))
    .filter((s) => { const age = t - Date.parse(s.seenAt); return age >= 0 && age < SIGHTING_FADE_MS; })
    .sort((a, b) => b.seenAt.localeCompare(a.seenAt));
}

/**
 * What a volunteer may know: per cluster, the latest report, only as "moved" or "cleared" and a clock time.
 * An eviction report reads as "moved" and carries no detail.
 */
function volunteerSightings(list: Sighting[]) {
  const seen = new Set<string>();
  const out: Array<{ clusterId: string; kind: 'moved' | 'cleared'; at: string }> = [];
  for (const s of list) { // newest first
    if (seen.has(s.clusterId)) continue;
    seen.add(s.clusterId);
    out.push({ clusterId: s.clusterId, kind: s.kind === 'cleared' ? 'cleared' : 'moved', at: hhmm(s.seenAt) });
  }
  return out;
}

// ---------------------------------------------------------------- handlers

function pickSnap(list: Snapshot[], hour: string) {
  const s = list.find((x) => x.hour === hour);
  return s ? { at: s.at, unmetByItem: s.unmetByItem, openNeeds: s.openNeeds, activeClaims: s.activeClaims, clustersCovered: s.clustersCovered } : null;
}

async function board({ deps, now }: Ctx): Promise<[number, unknown]> {
  const night = await deps.getNight(now);
  const [{ needs, stock, runs: ranked }, events, clusters, coverage, feeds, sightings, idRefusals, snaps] = await Promise.all([
    computeRuns(deps, now, night),
    recentEvents(deps, now),
    deps.clusters.listClusters(),
    deps.clusters.coverageForNight(nightKey(now)),
    currentFeeds(deps, now),
    liveSightings(deps, now),
    deps.clusters.refusalsForNight(nightKey(now)),
    deps.snapshots ? deps.snapshots(nightKey(now)).catch(() => [] as Snapshot[]) : Promise.resolve([] as Snapshot[]),
  ]);
  const sh = shelterIndex(deps);
  const decoratedNeeds = needs
    .map((n) => {
      const s = sh.get(n.shelterId);
      return {
        ...n,
        priority: s ? priority(n, s, night) : 0,
        shelterName: s?.name ?? null,
        district: s?.district ?? null,
        locationKnown: s?.locationKnown ?? false,
      };
    })
    .sort((a, b) => b.priority - a.priority);

  const known = new Set(clusters.map((c) => c.id));
  const coveredIds = new Set(coverage.filter((c) => known.has(c.clusterId)).map((c) => c.clusterId));
  const coveredEarly = new Set(coverage.filter((c) => known.has(c.clusterId) && before11pm(new Date(c.at))).map((c) => c.clusterId));

  const coldWaveNight = night.level === 'cold_wave' || night.level === 'severe_cold_wave';
  const met = needsMetWithin24h(events);
  const byId = new Map(clusters.map((c) => [c.id, c]));
  const occ = feeds.occupancy;
  return [200, {
    night,
    needs: decoratedNeeds,
    stock,
    runs: decorateRuns(deps, ranked.slice(0, 50), needs),
    activeClaims: await activeClaims(deps, events),
    // The board's four outcome numbers. `metrics` is the old name, kept for one release.
    outcomes: { clustersCoveredBefore11: coveredEarly.size, clustersTotal: clusters.length, needsMetWithin24h: met, coldWaveNight },
    metrics: {
      coldWaveNight,
      clustersCoveredBefore11pm: coveredEarly.size,
      clustersCoveredTonight: coveredIds.size,
      clustersTotal: clusters.length,
      needsMetWithin24h: met,
    },
    // Tonight's drops in the shape the web board draws (counts only; `by` is a short opaque hash).
    coverage: coverage.flatMap((c) => {
      const k = byId.get(c.clusterId);
      if (!k) return [];
      return [{
        id: c.id, spotId: c.clusterId, lat: k.lat, lon: k.lon, at: c.at, by: createHash('sha1').update(c.by).digest('hex').slice(0, 6),
        items: Object.values(c.items).reduce<number>((a, v) => a + (v ?? 0), 0), asleep: c.asleep, woke: c.wokeForTheft ? 1 : 0,
      }];
    }),
    sightings: sightings.map((x) => ({ clusterId: x.clusterId, kind: x.kind, seenAt: x.seenAt })),
    idRefusals,
    ...(deps.snapshots ? { snapshots: { nine: pickSnap(snaps, '21'), eleven: pickSnap(snaps, '23') } } : {}),
    dataQuality: {
      officialAsOf: occ?.asOf ?? null,
      shelterReporting: occ ? { reporting: occ.reporting, total: occ.total } : null,
    },
  }];
}

async function runs({ deps, now, query }: Ctx): Promise<[number, unknown]> {
  const q = schemas.runsQuery.parse({ lat: query.lat, lon: query.lon });
  const night = await deps.getNight(now);
  const from = q.lat !== undefined && q.lon !== undefined ? { lat: q.lat, lon: q.lon } : undefined;
  const { runs: ranked, needs } = await computeRuns(deps, now, night, from);
  const seen = await liveSightings(deps, now);
  return [200, { night, runs: decorateRuns(deps, ranked.slice(0, 20), needs), sightings: volunteerSightings(seen) }];
}

async function claim(c: Ctx): Promise<[number, unknown]> {
  const { deps, now, who, body } = c;
  const { clientAt: bodyAt, ...b } = schemas.claim.parse(body());
  const clientAt = clientAtOf(c, bodyAt);
  const r = await deps.repo.claim({ ...b, volunteerId: who!.sub, now, maxActive: MAX_ACTIVE_CLAIMS, ...(clientAt ? { clientAt } : {}) });
  if (!r.ok) return [409, { error: 'claim_failed', reason: r.reason }];
  return [201, { claim: r.claim }];
}

async function picked(c: Ctx): Promise<[number, unknown]> {
  const { deps, now, who, params, body } = c;
  schemas.empty.parse(body());
  return [200, { claim: await deps.repo.markPicked(params.id!, who!.sub, now, clientAtOf(c)) }];
}

async function delivered(c: Ctx): Promise<[number, unknown]> {
  const { deps, now, who, params, body } = c;
  schemas.empty.parse(body());
  return [200, { claim: await deps.repo.deliver(params.id!, who!.sub, now, clientAtOf(c)) }];
}

/** The phone's time for an offline action: body field first, then the x-client-at header; an unreadable header is ignored. */
function clientAtOf({ header }: Ctx, fromBody?: string): string | undefined {
  if (fromBody) return new Date(fromBody).toISOString();
  const raw = header('x-client-at');
  const t = raw ? Date.parse(raw) : NaN;
  return Number.isFinite(t) ? new Date(t).toISOString() : undefined;
}

/** The retry key of a write, if the client sent one (a valid id), else undefined. */
function idemKey({ header }: Ctx): string | undefined {
  const raw = header('idempotency-key');
  if (raw === undefined) return undefined;
  if (!idStr.safeParse(raw).success) throw bad('invalid_idempotency_key');
  return raw;
}

async function postNeed(c: Ctx): Promise<[number, unknown]> {
  const { deps, now, who, body } = c;
  const b = schemas.need.parse(body());
  const key = idemKey(c);
  if (!b.id && key) b.id = key; // a retried POST lands on the same need, never a second one
  const isCoordinator = who!.roles.includes('coordinator');
  if (!isCoordinator && !ownsShelter(who, b.shelterId)) throw forbidden();
  const shelter = shelterIndex(deps).get(b.shelterId);
  if (!shelter) throw notFound('shelter_not_found');
  if (b.id) {
    const existing = await deps.repo.getNeed(b.id);
    if (existing && existing.shelterId !== b.shelterId) throw forbidden();
  }
  const night = await deps.getNight(now);
  const needsReview = overCapacity(shelter, b.counts, b.peopleTonight);
  // An edit is the new total: an item the shelter dropped from the list is no longer needed (0), not "unchanged".
  const before = b.id ? await deps.repo.getNeed(b.id) : null;
  const remaining: Counts = { ...b.counts };
  if (before) for (const it of new Set([...Object.keys(before.requested), ...Object.keys(before.remaining)] as ItemType[])) remaining[it] ??= 0;
  const draft = {
    shelterId: b.shelterId, remaining, requested: b.counts, flags: b.flags,
    peopleTonight: b.peopleTonight, source: b.source,
    ...(needsReview ? { needsReview: true } : {}),
  };
  const score = priority({ ...draft, id: b.id ?? 'new', status: 'open', version: 0, createdAt: now.toISOString() }, shelter, night);
  const clientAt = clientAtOf(c);
  const need = await deps.repo.upsertNeed({ ...draft, ...(b.id ? { id: b.id } : {}), priority: score, ...(clientAt ? { clientAt } : {}) });
  return [201, { need: { ...need, priority: score } }];
}

async function confirmNeed(c: Ctx): Promise<[number, unknown]> {
  const { deps, who, params, body } = c;
  const b = schemas.confirm.parse(body());
  const key = idemKey(c);
  const need = await needOr404(deps, params.id!);
  if (!ownsShelter(who, need.shelterId)) throw forbidden();
  return [200, { need: await deps.repo.confirmByShelter(need.id, b.received, key, clientAtOf(c)) }];
}

async function approveNeed({ deps, params, body }: Ctx): Promise<[number, unknown]> {
  schemas.empty.parse(body());
  const need = await needOr404(deps, params.id!);
  return [200, { need: await deps.repo.setNeedReview(need.id, false) }];
}

async function closeNeed({ deps, who, params, body }: Ctx): Promise<[number, unknown]> {
  const b = schemas.close.parse(body());
  const need = await needOr404(deps, params.id!);
  if (!ownsShelter(who, need.shelterId)) {
    if (!who!.roles.includes('coordinator')) throw forbidden();
    if (!b.reason) throw bad('reason_required');
  }
  return [200, { need: await deps.repo.closeNeed(need.id, b.reason) }];
}

async function postStock(c: Ctx): Promise<[number, unknown]> {
  const { deps, now, who, params, body } = c;
  const b = schemas.stock.parse(body());
  const pointId = params.pointId!;
  const isCoordinator = who!.roles.includes('coordinator');
  if (!isCoordinator && !(who!.roles.includes('point') && who!.pointId === pointId)) throw forbidden();
  if (!deps.points.some((p) => p.id === pointId)) throw notFound('point_not_found');
  return [200, { stock: await deps.repo.putStock(pointId, b.counts, now, clientAtOf(c)) }];
}

const resolvers = new WeakMap<Deps, ReturnType<typeof createTokenResolver>>();

async function resolveToken({ deps, now, params }: Ctx): Promise<[number, unknown]> {
  const code = normaliseToken(params.code!);
  if (!code) throw bad('invalid_code');
  let resolve = resolvers.get(deps);
  if (!resolve) { resolve = createTokenResolver(deps.shelters, deps.tokens); resolvers.set(deps, resolve); }
  const shelterId = await resolve(code);
  const shelter = shelterId ? shelterIndex(deps).get(shelterId) : undefined;
  if (!shelter) throw notFound('token_not_found');
  // Public route: read through the shared 4 s cache instead of a GSI query per request.
  const open = (await openAndStock(deps, now))[0].filter((n) => n.shelterId === shelter.id);
  return [200, {
    kind: 'shelter',
    code,
    shelterId: shelter.id,
    path: `/shelter/${shelter.id}`,
    shelter: publicShelter(shelter),
    openNeedId: open[0]?.id ?? null,
  }];
}

/** Token cards for printing: every shelter's current code. Coordinators only. */
async function listTokens({ deps }: Ctx): Promise<[number, unknown]> {
  return [200, { tokens: deps.shelters.map((s) => ({ shelterId: s.id, code: tokenForShelter(s.id) })) }];
}

async function myClaims({ deps, who }: Ctx): Promise<[number, unknown]> {
  const list = await deps.repo.listClaimsForVolunteer(who!.sub);
  const mine = list.filter((c) => c.status !== 'expired').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50);
  return [200, { claims: mine }];
}

/** Polling stand-in for the /vol/<id> AppSync channel: this volunteer's redirects after `since`. */
async function volEvents({ deps, now, who, params, query }: Ctx): Promise<[number, unknown]> {
  if (params.id !== who!.sub) throw forbidden();
  const since = query.since ?? '';
  const claims = (await deps.repo.listClaimsForVolunteer(who!.sub)) as Array<Claim & { redirectedAt?: string }>;
  const redirected = claims.filter((c) => c.redirectedAt && c.redirectedAt > since && ['held', 'picked', 'redirected'].includes(c.status));
  if (!redirected.length) return [200, { events: [] }];
  const night = await deps.getNight(now);
  const [needs] = await openAndStock(deps, now);
  const sh = shelterIndex(deps);
  const events = redirected.sort((a, b) => a.redirectedAt!.localeCompare(b.redirectedAt!)).map((c) => {
    const point = deps.points.find((p) => p.id === c.pointId);
    const [run] = rankRuns(
      needs.filter((n) => n.id !== c.needId && !n.needsReview), sh,
      [{ pointId: c.pointId, available: { [c.item]: c.qty }, version: 0 }], deps.points, night,
      point ? { lat: point.lat, lon: point.lon } : undefined,
    );
    return { type: 'redirect' as const, claimId: c.id, newRun: run ? decorateRuns(deps, [run], needs)[0]! : null, at: c.redirectedAt! };
  });
  return [200, { events }];
}

async function shelterView({ deps, now, who, params }: Ctx): Promise<[number, unknown]> {
  const shelterId = params.id!;
  if (!who!.roles.includes('coordinator') && !ownsShelter(who, shelterId)) throw forbidden();
  if (!shelterIndex(deps).has(shelterId)) throw notFound('shelter_not_found');
  const [needs] = await openAndStock(deps, now);
  const need = needs.filter((n) => n.shelterId === shelterId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
  if (!need) return [200, { need: null, incoming: [] }];
  const active = await activeClaims(deps, deps.repo.listActiveClaims ? [] : await recentEvents(deps, now));
  // The caretaker sees what is coming, not who is bringing it.
  const incoming = active.filter((c) => c.needId === need.id).map(({ volunteerId: _v, ...rest }) => rest);
  return [200, { need, incoming }];
}

async function coverageList({ deps, now }: Ctx): Promise<[number, unknown]> {
  const list = await deps.clusters.coverageForNight(nightKey(now));
  return [200, { coverage: list.map(({ by: _by, ...rest }) => rest) }];
}

async function listClusters({ deps, now, who }: Ctx): Promise<[number, unknown]> {
  const isCoordinator = who!.roles.includes('coordinator');
  const [clusters, coverage, sightings] = await Promise.all([
    deps.clusters.listClusters(), deps.clusters.coverageForNight(nightKey(now)), liveSightings(deps, now),
  ]);
  const byCluster = new Map<string, Coverage[]>();
  for (const c of coverage) byCluster.set(c.clusterId, [...(byCluster.get(c.clusterId) ?? []), c]);
  const covered = clusters.filter((c) => byCluster.has(c.id));
  return [200, {
    night: nightKey(now),
    clusters: clusters.map((c) => {
      const mine = sightings.filter((s) => s.clusterId === c.id);
      // Volunteers only learn that a spot was reported moved or cleared (an eviction reads as moved), and when.
      const note = volunteerSightings(mine)[0];
      return {
        ...blurCluster(c, isCoordinator),
        kind: c.kind ?? 'street',
        sensitive: c.sensitive === true,
        load: Math.ceil((c.approxCount * 11) / 10),
        coveredTonight: coverageSummary(byCluster.get(c.id) ?? []),
        nearbyCoveredTonight: covered.some((o) => haversineKm(c, o) <= NEARBY_KM),
        reported: note ? { kind: note.kind, at: note.at } : null,
        ...(isCoordinator ? { sightings: mine.map((s) => ({ id: s.id, kind: s.kind, seenAt: s.seenAt })) } : {}),
      };
    }),
  }];
}

async function postCoverage(c: Ctx): Promise<[number, unknown]> {
  const { deps, now, who, params, body } = c;
  const { proceed, clientAt: bodyAt, ...b } = schemas.coverage.parse(body());
  const clientAt = clientAtOf(c, bodyAt);
  const cluster = await deps.clusters.getCluster(params.id!);
  if (!cluster) throw notFound('cluster_not_found');
  const night = nightKey(now);
  const id = b.coverageId ?? randomUUID();
  const [all, tonight] = await Promise.all([deps.clusters.listClusters(), deps.clusters.coverageForNight(night)]);

  // The 200 m "already covered" check runs BEFORE anything is saved, so the volunteer's answer to it is on record.
  const byId = new Map(all.map((k) => [k.id, k]));
  const nearby = tonight
    .filter((x) => x.id !== id)
    .map((x) => ({ x, other: byId.get(x.clusterId) }))
    .filter((r): r is { x: Coverage; other: Cluster } => !!r.other && haversineKm(cluster, r.other) <= NEARBY_KM)
    .map(({ x, other }) => ({
      clusterId: other.id, landmark: other.landmark,
      // A women/children spot's exact distance would let a volunteer triangulate it: round to 100 m.
      distanceM: other.sensitive && !who!.roles.includes('coordinator')
        ? Math.round(haversineKm(cluster, other) * 10) * 100 : Math.round(haversineKm(cluster, other) * 1000),
      at: x.at, items: x.items,
    }));
  const warn = { clusterId: cluster.id, nearby: nearby.length, nearestM: Math.min(...nearby.map((n) => n.distanceM)) };

  if (nearby.length > 0 && proceed === false) {
    // Saw the warning and chose not to log a second drop here: nothing is saved, the choice is.
    await deps.repo.logEvent('dup_warning', warn, now, clientAt);
    await deps.repo.logEvent('dup_skipped', { clusterId: cluster.id }, now, clientAt);
    return [200, { skipped: true, alreadyCovered: true, nearby }];
  }

  const { coverage, created } = await deps.clusters.addCoverage({
    id, clusterId: cluster.id, night, at: now.toISOString(),
    items: b.items, asleep: b.asleep, wokeForTheft: b.wokeForTheft, by: who!.sub,
    ...(b.groupId ? { groupId: b.groupId } : {}),
  });
  if (created) { // a retried coverageId logs nothing a second time
    // Counts and the cluster id only: no author.
    await deps.repo.logEvent('coverage', {
      clusterId: cluster.id, coverageId: coverage.id, items: b.items, asleep: b.asleep, wokeForTheft: b.wokeForTheft,
      ...(b.groupId ? { groupId: b.groupId } : {}),
    }, now, clientAt);
    if (nearby.length > 0) {
      await deps.repo.logEvent('dup_warning', warn, now, clientAt);
      await deps.repo.logEvent('dup_overridden', { clusterId: cluster.id, confirmed: proceed === true }, now, clientAt);
    }
  }
  return [201, { coverage, alreadyCovered: nearby.length > 0, nearby }];
}

async function postSighting(c: Ctx): Promise<[number, unknown]> {
  const { deps, now, params, body } = c;
  const { clientAt: bodyAt, ...b } = schemas.sighting.parse(body());
  const key = idemKey(c);
  const cluster = await deps.clusters.getCluster(params.id!);
  if (!cluster) throw notFound('cluster_not_found');
  const { sighting, created } = await deps.clusters.addSighting({
    id: key ?? randomUUID(), clusterId: cluster.id, kind: b.kind, night: nightKey(now), seenAt: now.toISOString(),
  });
  // Counts only: which cluster and what kind. No author, no description of anyone.
  if (created) await deps.repo.logEvent('sighting', { clusterId: cluster.id, kind: b.kind }, now, clientAtOf(c, bodyAt));
  return [201, { sighting: { id: sighting.id, clusterId: sighting.clusterId, kind: sighting.kind, seenAt: sighting.seenAt } }];
}

/** Public: the latest current-weather and air readings the feeds job stored. Never errors; nothing stored = nulls. */
async function liveWeather({ deps, now }: Ctx): Promise<[number, unknown]> {
  const empty = { weather: null, air: null, at: now.toISOString() };
  const read = deps.feeds?.conditions;
  if (!read) return [200, empty];
  try { return [200, await cachedRead(deps, 'weather', now, () => read.call(deps.feeds, now))]; } catch { return [200, empty]; }
}

async function feedsCurrent({ deps, now }: Ctx): Promise<[number, unknown]> {
  return [200, await currentFeeds(deps, now)];
}

/** Vans as {id, label, ngo, phone, verified}; an unverified van never shows a phone number. */
async function rescueVans({ deps }: Ctx): Promise<[number, unknown]> {
  const file = deps.rescueVans ?? { vans: [] };
  const vans = file.vans.map((v) => {
    const x = v as Record<string, unknown>;
    const verified = x.verified === true;
    return { ...x, label: x.label ?? x.id, ngo: x.ngo ?? x.operator ?? null, verified, phone: verified ? (x.phone ?? null) : null };
  });
  return [200, { ...file, vans }];
}

/** "ID not required" refusal: one more for tonight, a count and the time. No who, no where beyond an optional shelter. */
async function postRefusal({ deps, now, who, body }: Ctx): Promise<[number, unknown]> {
  const b = schemas.refusal.parse(body());
  if (b.shelterId) {
    // Only a real shelter may be named, and a caretaker may only name their own.
    const onlyCaretaker = who!.roles.includes('shelter') && !who!.roles.includes('volunteer') && !who!.roles.includes('coordinator');
    if (onlyCaretaker && !ownsShelter(who, b.shelterId)) throw forbidden();
    if (!shelterIndex(deps).has(b.shelterId)) throw notFound('shelter_not_found');
  }
  await deps.clusters.addRefusal(nightKey(now), now.toISOString());
  await deps.repo.logEvent('id_refusal', b.shelterId ? { shelterId: b.shelterId } : {}, now);
  return [201, { ok: true }];
}

/** Seasons last about 120 nights; look a little further back than that. */
const DELETE_LOOKBACK_NIGHTS = 130;

/** "Delete my data". Claim history stays (stock must reconcile) but no longer points at a person. */
async function deleteMe({ deps, now, who }: Ctx): Promise<[number, unknown]> {
  const sub = who!.sub;
  const nights = Array.from({ length: DELETE_LOOKBACK_NIGHTS }, (_, i) => nightKey(new Date(now.getTime() - i * 24 * HOUR)));
  const [{ claims }, coverage] = await Promise.all([deps.repo.anonymiseVolunteer(sub), deps.clusters.anonymiseUser(sub, nights)]);
  await deps.repo.logEvent('user_deleted', { claims, coverage }, now); // counts only
  return [200, { deleted: true }];
}

// ---------------------------------------------------------------- logging

function consoleLog(): Log {
  const write = (level: string) => (msg: string, extra?: Record<string, unknown>) =>
    console.log(JSON.stringify({ level, message: msg, service: 'blanket-run-api', timestamp: new Date().toISOString(), ...extra }));
  return { info: write('INFO'), warn: write('WARN'), error: write('ERROR') };
}

/** Powertools Logger (structured JSON, Lambda context fields); console fallback if it cannot start. */
export async function makeLogger(): Promise<Log> {
  try {
    return new Logger({ serviceName: 'blanket-run-api' }) as unknown as Log;
  } catch {
    return consoleLog();
  }
}

// ---------------------------------------------------------------- Lambda entry point

const lambdaHandler = lazy(() => defaultDeps().then(createHandler));

/**
 * Builds the production dependencies: DynamoDB repo, DynamoDB cluster store (seeded from
 * data/clusters.json when present), tonight from cold-check's night store (simulated only
 * when nothing is stored), bundled shelter/point data.
 */
export async function defaultDeps(overrides: Partial<Deps> = {}): Promise<Deps> {
  const [{ createRepo }, { makeDocClient, TABLE_NAME }, { createDynamoClusterStore }, { createNightStore }, { createGetNight }, { createDynamoFeedReader }, shelters, points, rescueVansFile] = await Promise.all([
    import('./repo.js'),
    import('./table.js'),
    import('./cluster-store.js'),
    import('./cold-check.js'),
    import('./night.js'),
    import('./feeds/reader.js'),
    import('../../data/shelters.json', { with: { type: 'json' } }).then((m) => m.default as Shelter[]),
    import('../../data/collection-points.json', { with: { type: 'json' } }).then((m) => m.default as CollectionPoint[]),
    import('../../data/rescue-vans.json', { with: { type: 'json' } }).then((m) => m.default as { vans: unknown[] }),
  ]);
  const client = makeDocClient();
  // The HMAC key for token cards comes from SSM in Lambda (TOKEN_KEY is for dev and tests).
  if (process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.TOKEN_KEY_PARAM) await loadTokenKey();
  const readCache = Number(process.env.READ_CACHE_MS ?? (process.env.AWS_LAMBDA_FUNCTION_NAME ? 4000 : 0));
  return {
    cacheMs: Number.isFinite(readCache) ? readCache : 0,
    tokens: overrides.tokens ?? createDynamoTokenStore(client, TABLE_NAME),
    repo: overrides.repo ?? createRepo(client, TABLE_NAME),
    shelters,
    points,
    rescueVans: rescueVansFile as { vans: unknown[] },
    feeds: overrides.feeds ?? createDynamoFeedReader(client, TABLE_NAME),
    snapshots: overrides.snapshots ?? (async (night) => {
      const { QueryCommand } = await import('@aws-sdk/lib-dynamodb');
      return ((await client.send(new QueryCommand({ TableName: TABLE_NAME, KeyConditionExpression: 'PK = :p', ExpressionAttributeValues: { ':p': `SNAP#${night}` } }))).Items ?? []) as unknown as Snapshot[];
    }),
    clusters: overrides.clusters ?? createDynamoClusterStore(client, TABLE_NAME),
    getNight: overrides.getNight ?? createGetNight(createNightStore(client, TABLE_NAME)),
    logger: overrides.logger ?? await makeLogger(),
    ...overrides,
  };
}

export const handler: Handler = async (event) => {
  return (await lambdaHandler())(event);
};
