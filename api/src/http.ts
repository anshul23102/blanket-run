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
//   GET  /clusters                     volunteer, coordinator street clusters + tonight's coverage (DESIGN 9b)
//   POST /clusters/{id}/coverage       volunteer, coordinator log "covered tonight" (quiet mode)
//
// Privacy: bodies are validated with strict zod schemas, so a name, phone number or photo
// field is rejected rather than stored. Logs carry method, route template, status and timing
// only: never bodies, headers, IPs, user ids or path ids.
import { createHash, randomUUID } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { z } from 'zod';
import type { Claim, CollectionPoint, ColdNight, Counts, ItemType, Shelter, Stock } from '../../core/src/types.js';
import { ITEM_TYPES } from '../../core/src/types.js';
import { haversineKm } from '../../core/src/geo.js';
import { priority, rankRuns, type Run } from '../../core/src/rank.js';
import type { Repo, NeedRecord, AuditEvent } from './repo.js';
import { principalFrom, hasAnyRole, type Principal, type Role } from './auth.js';
import { Logger } from '@aws-lambda-powertools/logger';
import { type Cluster, type Coverage, type ClusterStore, NEARBY_KM } from './cluster-store.js';
import { nightKey } from './night.js';
import { tokenForShelter, normaliseToken, createTokenResolver, createDynamoTokenStore, loadTokenKey, type TokenStore } from './tokens.js';

export { type Cluster, type Coverage, type ClusterStore, createMemoryClusterStore, DEMO_CLUSTERS } from './cluster-store.js';
export { nightKey, simulatedNight, createGetNight } from './night.js';
export { tokenForShelter } from './tokens.js';

/** Most claims one volunteer may hold at once (held or picked), enforced inside the claim transaction. */
export const MAX_ACTIVE_CLAIMS = 3;
/** What one person can carry. */
export const MAX_CLAIM_QTY = 50;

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
    qty: z.number().int().min(1).max(MAX_CLAIM_QTY),
  }),
  need: z.strictObject({
    id: idStr.optional(),
    shelterId: idStr,
    counts: nonEmptyCounts,
    flags: z.strictObject({ womenChildren: z.boolean(), elderly: z.boolean(), wetNight: z.boolean() }),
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
  }),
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
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extraHeaders },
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
  method: 'GET' | 'POST';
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
interface ReadCache { open?: Slot<[NeedRecord[], Stock[]]>; events?: Slot<AuditEvent[]> }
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

function shelterIndex(deps: Deps) { return new Map(deps.shelters.map((s) => [s.id, s])); }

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

function decorateRuns(deps: Deps, list: Run[]) {
  const sh = shelterIndex(deps);
  const pt = new Map(deps.points.map((p) => [p.id, p]));
  return list.map((r) => ({ ...r, shelterName: sh.get(r.shelterId)?.name ?? null, pointName: pt.get(r.pointId)?.name ?? null }));
}

async function computeRuns(deps: Deps, now: Date, night: ColdNight, from?: { lat: number; lon: number }) {
  const [needs, stock] = await cachedRead(deps, 'open', now, () => Promise.all([deps.repo.listOpenNeeds(), deps.repo.listStock()]));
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


// ---------------------------------------------------------------- handlers

async function board({ deps, now }: Ctx): Promise<[number, unknown]> {
  const night = await deps.getNight(now);
  const [{ needs, stock, runs: ranked }, events, clusters, coverage] = await Promise.all([
    computeRuns(deps, now, night),
    recentEvents(deps, now),
    deps.clusters.listClusters(),
    deps.clusters.coverageForNight(nightKey(now)),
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

  return [200, {
    night,
    needs: decoratedNeeds,
    stock,
    runs: decorateRuns(deps, ranked.slice(0, 50)),
    activeClaims: await activeClaims(deps, events),
    metrics: {
      coldWaveNight: night.level === 'cold_wave' || night.level === 'severe_cold_wave',
      clustersCoveredBefore11pm: coveredEarly.size,
      clustersCoveredTonight: coveredIds.size,
      clustersTotal: clusters.length,
      needsMetWithin24h: needsMetWithin24h(events),
    },
  }];
}

async function runs({ deps, now, query }: Ctx): Promise<[number, unknown]> {
  const q = schemas.runsQuery.parse({ lat: query.lat, lon: query.lon });
  const night = await deps.getNight(now);
  const from = q.lat !== undefined && q.lon !== undefined ? { lat: q.lat, lon: q.lon } : undefined;
  const { runs: ranked } = await computeRuns(deps, now, night, from);
  return [200, { night, runs: decorateRuns(deps, ranked.slice(0, 20)) }];
}

async function claim({ deps, now, who, body }: Ctx): Promise<[number, unknown]> {
  const b = schemas.claim.parse(body());
  const r = await deps.repo.claim({ ...b, volunteerId: who!.sub, now, maxActive: MAX_ACTIVE_CLAIMS });
  if (!r.ok) return [409, { error: 'claim_failed', reason: r.reason }];
  return [201, { claim: r.claim }];
}

async function picked({ deps, now, who, params, body }: Ctx): Promise<[number, unknown]> {
  schemas.empty.parse(body());
  return [200, { claim: await deps.repo.markPicked(params.id!, who!.sub, now) }];
}

async function delivered({ deps, now, who, params, body }: Ctx): Promise<[number, unknown]> {
  schemas.empty.parse(body());
  return [200, { claim: await deps.repo.deliver(params.id!, who!.sub, now) }];
}

/** The retry key of a write, if the client sent one (a valid id), else undefined. */
function idemKey({ header }: Ctx): string | undefined {
  const raw = header('idempotency-key');
  if (raw === undefined) return undefined;
  if (!idStr.safeParse(raw).success) throw bad('invalid_idempotency_key');
  return raw;
}

/** Counts far above what the shelter can hold are held for a coordinator (not ranked for volunteers). */
function overCapacity(shelter: Shelter, counts: Counts, peopleTonight: number): boolean {
  const cap = shelter.capacity;
  if (!(cap > 0)) return false;
  return Object.values(counts).some((v) => (v ?? 0) > 2 * cap) || peopleTonight > 1.5 * cap;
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
  const draft = {
    shelterId: b.shelterId, remaining: b.counts, requested: b.counts, flags: b.flags,
    peopleTonight: b.peopleTonight, source: b.source,
    ...(needsReview ? { needsReview: true } : {}),
  };
  const score = priority({ ...draft, id: b.id ?? 'new', status: 'open', version: 0, createdAt: now.toISOString() }, shelter, night);
  const need = await deps.repo.upsertNeed({ ...draft, ...(b.id ? { id: b.id } : {}), priority: score });
  return [201, { need: { ...need, priority: score } }];
}

async function confirmNeed(c: Ctx): Promise<[number, unknown]> {
  const { deps, who, params, body } = c;
  const b = schemas.confirm.parse(body());
  const key = idemKey(c);
  const need = await needOr404(deps, params.id!);
  if (!ownsShelter(who, need.shelterId)) throw forbidden();
  return [200, { need: await deps.repo.confirmByShelter(need.id, b.received, key) }];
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

async function postStock({ deps, who, params, body }: Ctx): Promise<[number, unknown]> {
  const b = schemas.stock.parse(body());
  const pointId = params.pointId!;
  const isCoordinator = who!.roles.includes('coordinator');
  if (!isCoordinator && !(who!.roles.includes('point') && who!.pointId === pointId)) throw forbidden();
  if (!deps.points.some((p) => p.id === pointId)) throw notFound('point_not_found');
  return [200, { stock: await deps.repo.putStock(pointId, b.counts) }];
}

const resolvers = new WeakMap<Deps, ReturnType<typeof createTokenResolver>>();

async function resolveToken({ deps, params }: Ctx): Promise<[number, unknown]> {
  const code = normaliseToken(params.code!);
  if (!code) throw bad('invalid_code');
  let resolve = resolvers.get(deps);
  if (!resolve) { resolve = createTokenResolver(deps.shelters, deps.tokens); resolvers.set(deps, resolve); }
  const shelterId = await resolve(code);
  const shelter = shelterId ? shelterIndex(deps).get(shelterId) : undefined;
  if (!shelter) throw notFound('token_not_found');
  const open = (await deps.repo.listOpenNeeds()).filter((n) => n.shelterId === shelter.id);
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
  const [needs] = await cachedRead(deps, 'open', now, () => Promise.all([deps.repo.listOpenNeeds(), deps.repo.listStock()]));
  const sh = shelterIndex(deps);
  const events = redirected.sort((a, b) => a.redirectedAt!.localeCompare(b.redirectedAt!)).map((c) => {
    const point = deps.points.find((p) => p.id === c.pointId);
    const [run] = rankRuns(
      needs.filter((n) => n.id !== c.needId && !n.needsReview), sh,
      [{ pointId: c.pointId, available: { [c.item]: c.qty }, version: 0 }], deps.points, night,
      point ? { lat: point.lat, lon: point.lon } : undefined,
    );
    return { type: 'redirect' as const, claimId: c.id, newRun: run ? decorateRuns(deps, [run])[0]! : null, at: c.redirectedAt! };
  });
  return [200, { events }];
}

async function shelterView({ deps, now, who, params }: Ctx): Promise<[number, unknown]> {
  const shelterId = params.id!;
  if (!who!.roles.includes('coordinator') && !ownsShelter(who, shelterId)) throw forbidden();
  if (!shelterIndex(deps).has(shelterId)) throw notFound('shelter_not_found');
  const [needs] = await cachedRead(deps, 'open', now, () => Promise.all([deps.repo.listOpenNeeds(), deps.repo.listStock()]));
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

async function listClusters({ deps, now }: Ctx): Promise<[number, unknown]> {
  const [clusters, coverage] = await Promise.all([deps.clusters.listClusters(), deps.clusters.coverageForNight(nightKey(now))]);
  const byCluster = new Map<string, Coverage[]>();
  for (const c of coverage) byCluster.set(c.clusterId, [...(byCluster.get(c.clusterId) ?? []), c]);
  const covered = clusters.filter((c) => byCluster.has(c.id));
  return [200, {
    night: nightKey(now),
    clusters: clusters.map((c) => ({
      ...c,
      load: Math.ceil(c.approxCount * 1.1),
      coveredTonight: coverageSummary(byCluster.get(c.id) ?? []),
      nearbyCoveredTonight: covered.some((o) => haversineKm(c, o) <= NEARBY_KM),
    })),
  }];
}

async function postCoverage({ deps, now, who, params, body }: Ctx): Promise<[number, unknown]> {
  const b = schemas.coverage.parse(body());
  const cluster = await deps.clusters.getCluster(params.id!);
  if (!cluster) throw notFound('cluster_not_found');
  const night = nightKey(now);
  const id = b.coverageId ?? randomUUID();
  const [all, tonight] = await Promise.all([deps.clusters.listClusters(), deps.clusters.coverageForNight(night)]);
  const { coverage } = await deps.clusters.addCoverage({
    id, clusterId: cluster.id, night, at: now.toISOString(),
    items: b.items, asleep: b.asleep, wokeForTheft: b.wokeForTheft, by: who!.sub,
    ...(b.groupId ? { groupId: b.groupId } : {}),
  });
  const byId = new Map(all.map((c) => [c.id, c]));
  const nearby = tonight
    .filter((c) => c.id !== coverage.id)
    .map((c) => ({ c, other: byId.get(c.clusterId) }))
    .filter((x): x is { c: Coverage; other: Cluster } => !!x.other && haversineKm(cluster, x.other) <= NEARBY_KM)
    .map(({ c, other }) => ({
      clusterId: other.id, landmark: other.landmark,
      distanceM: Math.round(haversineKm(cluster, other) * 1000), at: c.at, items: c.items,
    }));
  return [201, { coverage, alreadyCovered: nearby.length > 0, nearby }];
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

let lambdaHandler: Promise<Handler> | undefined;

/**
 * Builds the production dependencies: DynamoDB repo, DynamoDB cluster store (seeded from
 * data/clusters.json when present), tonight from cold-check's night store (simulated only
 * when nothing is stored), bundled shelter/point data.
 */
export async function defaultDeps(overrides: Partial<Deps> = {}): Promise<Deps> {
  const [{ createRepo }, { makeDocClient, TABLE_NAME }, { createDynamoClusterStore }, { createNightStore }, { createGetNight }, shelters, points] = await Promise.all([
    import('./repo.js'),
    import('./table.js'),
    import('./cluster-store.js'),
    import('./cold-check.js'),
    import('./night.js'),
    import('../../data/shelters.json', { with: { type: 'json' } }).then((m) => m.default as Shelter[]),
    import('../../data/collection-points.json', { with: { type: 'json' } }).then((m) => m.default as CollectionPoint[]),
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
    clusters: overrides.clusters ?? createDynamoClusterStore(client, TABLE_NAME),
    getNight: overrides.getNight ?? createGetNight(createNightStore(client, TABLE_NAME)),
    logger: overrides.logger ?? await makeLogger(),
    ...overrides,
  };
}

export const handler: Handler = async (event) => {
  lambdaHandler ??= defaultDeps().then(createHandler);
  return (await lambdaHandler)(event);
};
