// DynamoDB Streams -> live updates (AppSync Events) and mid-route redirects.
//
// For each stream batch:
//  1. Board: every NEED / POINT(STOCK) / CLAIM change becomes a compact delta (counts and opaque
//     ids only, never volunteer ids or names). All deltas of the batch go out as ONE publish to
//     '/board' ({type:'board', changes}), the latest image per item winning.
//  2. Redirects: a claim is over-committed when the need it serves no longer wants its units.
//     - Need closed while claims are en route: fanout calls repo.reduceNeed(needId, 0 for every
//       item), which detaches all held/picked claims and returns them.
//     - Need reduced (shelter sent a smaller count): repo.upsertNeed already ran repo.reduceNeed
//       in the same request, which set `detached = true` on the over-committed claims. Those
//       claim records arrive in this stream (detached: absent -> true) and are the trigger; we
//       cannot call reduceNeed again from the need image alone, because `remaining` already
//       excludes the units en route and re-deriving the total would give units back.
//     For each candidate: publish {type:'redirect', claimId, newRun, ...} to '/vol/<volunteerId>',
//     where newRun is the best rankRuns() run that starts at the claim's point with the claim's
//     item and qty (or null if no other open need wants it), then mark the claim redirected.
//     Publish happens before the mark, so a failed publish is retried by the stream (at least
//     once); the mark (`redirectedAt`) stops the same claim being redirected twice.
//     A picked claim (units in hand) gets status 'redirected'. A held claim keeps status 'held'
//     plus `redirectedAt`, so repo.expire can still return its units to stock if the volunteer
//     never picks them up (a 'redirected' held claim would hold stock forever).
//  3. Expiry: a new held claim (CLAIM INSERT) gets its EventBridge Scheduler expiry (idempotent).
import { unmarshall } from '@aws-sdk/util-dynamodb';
import type { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { readFile } from 'node:fs/promises';
import type { Claim, CollectionPoint, ColdNight, Counts, ItemType, Shelter } from '../../core/src/types.js';
import { ITEM_TYPES } from '../../core/src/types.js';
import { rankRuns, type Run } from '../../core/src/rank.js';
import { lazy } from './lazy.js';
import type { Repo } from './repo.js';
import type { ScheduleExpiry } from './expiry.js';

/** The subset of a DynamoDB Streams record we read (aws-lambda's DynamoDBRecord fits). */
export interface StreamRecordLike {
  eventID?: string;
  eventName?: 'INSERT' | 'MODIFY' | 'REMOVE' | string;
  dynamodb?: { Keys?: Record<string, any>; NewImage?: Record<string, any>; OldImage?: Record<string, any> };
}

export interface RankContext { shelters: Map<string, Shelter>; points: CollectionPoint[]; night: ColdNight }

export interface FanoutDeps {
  publish(channel: string, payload: unknown): Promise<void>;
  repo: Repo;
  /** Shelters, points and tonight's night for rankRuns. Default: data/*.json and a neutral 'cold' night. */
  context?: () => Promise<RankContext>;
  /** Persists the redirect mark. Default: none (dedup within the batch and via claim.redirectedAt only). */
  markRedirected?: (claim: Claim, at: Date) => Promise<boolean>;
  /** Called for every newly inserted held claim. */
  scheduleExpiry?: ScheduleExpiry;
  now?: () => Date;
}

export type BoardChange =
  | { kind: 'need'; id: string; shelterId?: string; status?: string; remaining?: Counts; flags?: unknown; peopleTonight?: number; version?: number; removed?: true }
  | { kind: 'stock'; id: string; available?: Counts; version?: number; removed?: true }
  | { kind: 'claim'; id: string; needId?: string; pointId?: string; item?: ItemType; qty?: number; status?: string; expiresAt?: string; removed?: true };

export interface RedirectMessage {
  type: 'redirect';
  claimId: string;
  fromNeedId: string;
  reason: 'need_reduced' | 'need_closed';
  newRun: Run | null;
  at: string;
}

export interface FanoutResult { boardChanges: number; redirects: Array<{ claimId: string; volunteerId: string }> }

type Img = Record<string, any>;
const img = (raw?: Record<string, any>): Img | null => (raw ? (unmarshall(raw as any) as Img) : null);
const pkOf = (r: StreamRecordLike, n: Img | null, o: Img | null): string =>
  (n?.PK ?? o?.PK ?? (r.dynamodb?.Keys ? (unmarshall(r.dynamodb.Keys as any) as Img).PK : '')) as string;
const skOf = (r: StreamRecordLike, n: Img | null, o: Img | null): string =>
  (n?.SK ?? o?.SK ?? (r.dynamodb?.Keys ? (unmarshall(r.dynamodb.Keys as any) as Img).SK : '')) as string;
const setSize = (v: unknown) => (v instanceof Set ? v.size : Array.isArray(v) ? v.length : 0);

function toClaim(i: Img): Claim {
  return {
    id: i.id, volunteerId: i.volunteerId, pointId: i.pointId, needId: i.needId, item: i.item,
    qty: i.qty, status: i.status, expiresAt: i.expiresAt, createdAt: i.createdAt,
  };
}

function boardChange(kind: 'need' | 'stock' | 'claim', id: string, i: Img | null): BoardChange {
  if (!i) return { kind, id, removed: true } as BoardChange;
  if (kind === 'need') {
    return { kind, id, shelterId: i.shelterId, status: i.status, remaining: i.remaining, flags: i.flags, peopleTonight: i.peopleTonight, version: i.version };
  }
  if (kind === 'stock') return { kind, id, available: i.available, version: i.version };
  return { kind, id, needId: i.needId, pointId: i.pointId, item: i.item, qty: i.qty, status: i.status, expiresAt: i.expiresAt };
}

const DEFAULT_DATA_DIR = new URL('../../data/', import.meta.url);

/** Default rank context: cleaned shelters + collection points from data/, a neutral night. */
export async function loadDefaultContext(night?: ColdNight): Promise<RankContext> {
  const dir = process.env.DATA_DIR ? new URL(`file://${process.env.DATA_DIR.replace(/\/?$/, '/')}`) : DEFAULT_DATA_DIR;
  const [shelters, points] = await Promise.all([
    readFile(new URL('shelters.json', dir), 'utf8').then((t) => JSON.parse(t) as Shelter[]),
    readFile(new URL('collection-points.json', dir), 'utf8').then((t) => JSON.parse(t) as CollectionPoint[]),
  ]);
  const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
  return {
    shelters: new Map(shelters.map((s) => [s.id, s])),
    points,
    night: night ?? { date: today, minTempC: 8, departureC: null, wet: false, level: 'cold' },
  };
}

export async function onStreamRecords(records: StreamRecordLike[], deps: FanoutDeps): Promise<FanoutResult> {
  const now = (deps.now ?? (() => new Date()))();
  const board = new Map<string, BoardChange>();
  const candidates = new Map<string, { claim: Claim; reason: RedirectMessage['reason'] }>();
  const closedNeeds: Array<{ id: string; items: ItemType[] }> = [];
  const newClaims: Claim[] = [];

  for (const r of records) {
    const n = img(r.dynamodb?.NewImage);
    const o = img(r.dynamodb?.OldImage);
    const pk = pkOf(r, n, o);
    const sk = skOf(r, n, o);
    const removed = r.eventName === 'REMOVE';
    const cur = removed ? null : n;

    if (pk.startsWith('NEED#') && sk === 'META') {
      const id = pk.slice(5);
      board.set(`need:${id}`, boardChange('need', id, cur));
      if (r.eventName === 'MODIFY' && o?.status === 'open' && n?.status === 'closed' && setSize(n?.claimIds) > 0) {
        const items = ITEM_TYPES.filter((it) =>
          [n.remaining, n.requested, o.remaining].some((c: Counts | undefined) => c && c[it] !== undefined));
        closedNeeds.push({ id, items });
      }
    } else if (pk.startsWith('POINT#') && sk === 'STOCK') {
      const id = pk.slice(6);
      board.set(`stock:${id}`, boardChange('stock', id, cur));
    } else if (pk.startsWith('CLAIM#') && sk === 'META') {
      const id = pk.slice(6);
      board.set(`claim:${id}`, boardChange('claim', id, cur));
      if (r.eventName === 'INSERT' && n?.status === 'held') newClaims.push(toClaim(n));
      if (r.eventName === 'MODIFY' && n?.detached === true && o?.detached !== true &&
          (n.status === 'held' || n.status === 'picked') && !n.redirectedAt) {
        candidates.set(id, { claim: toClaim(n), reason: 'need_reduced' });
      }
    }
  }

  // 1. Board: one publish per batch.
  // Best effort: the board also polls, and a slow or failing AppSync must not block the expiry schedules and
  // redirects below (a thrown error would retry the whole batch and then park it in the DLQ).
  if (board.size) {
    try {
      await deps.publish('/board', { type: 'board', at: now.toISOString(), changes: [...board.values()] });
    } catch (e) {
      console.warn(JSON.stringify({ level: 'WARN', message: 'board publish failed', service: 'blanket-run-fanout', errorName: (e as Error)?.name ?? 'error' }));
    }
  }

  // 3. Expiry schedules for new claims.
  if (deps.scheduleExpiry) for (const c of newClaims) await deps.scheduleExpiry(c);

  // 2a. Closed needs: detach everything still en route.
  for (const { id, items } of closedNeeds) {
    const zeros: Counts = Object.fromEntries(items.map((it) => [it, 0]));
    const over = await deps.repo.reduceNeed(id, zeros);
    for (const c of over) if (!candidates.has(c.id)) candidates.set(c.id, { claim: c, reason: 'need_closed' });
  }

  // 2b. Redirect each over-committed claim once.
  const redirects = await redirectClaims([...candidates.values()], deps, now);

  return { boardChanges: board.size, redirects };
}

/**
 * Publishes a redirect to each over-committed claim's volunteer and marks the claim, once.
 * Used by onStreamRecords and by the local dev server (which has no stream).
 */
export async function redirectClaims(
  candidates: Array<{ claim: Claim; reason: RedirectMessage['reason'] }>,
  deps: Pick<FanoutDeps, 'publish' | 'repo' | 'context' | 'markRedirected'>,
  now: Date,
): Promise<FanoutResult['redirects']> {
  const redirects: FanoutResult['redirects'] = [];
  let ctx: RankContext | undefined;
  let openNeeds: Awaited<ReturnType<Repo['listOpenNeeds']>> | undefined;
  for (const { claim: seen, reason } of candidates) {
    const fresh = (await deps.repo.getClaim(seen.id)) as (Claim & { redirectedAt?: string }) | null;
    if (!fresh || fresh.redirectedAt || (fresh.status !== 'held' && fresh.status !== 'picked')) continue;

    ctx ??= await (deps.context ?? (() => loadDefaultContext()))();
    openNeeds ??= await deps.repo.listOpenNeeds();
    const point = ctx.points.find((p) => p.id === fresh.pointId);
    const runs = rankRuns(
      openNeeds.filter((x) => x.id !== fresh.needId),
      ctx.shelters,
      [{ pointId: fresh.pointId, available: { [fresh.item]: fresh.qty }, version: 0 }],
      ctx.points,
      ctx.night,
      point ? { lat: point.lat, lon: point.lon } : undefined,
    );
    const msg: RedirectMessage = { type: 'redirect', claimId: fresh.id, fromNeedId: fresh.needId, reason, newRun: runs[0] ?? null, at: now.toISOString() };
    await deps.publish(`/vol/${fresh.volunteerId}`, msg);
    const marked = deps.markRedirected ? await deps.markRedirected(fresh, now) : true;
    if (marked) {
      // Counts and ids of things only, never the volunteer. A failed audit write must not undo the redirect.
      try {
        await deps.repo.logEvent('redirected', {
          claimId: fresh.id, fromNeedId: fresh.needId, toNeedId: msg.newRun?.needId ?? null,
          pointId: fresh.pointId, item: fresh.item, qty: fresh.qty, reason,
        }, now);
      } catch { /* audit only */ }
    }
    redirects.push({ claimId: fresh.id, volunteerId: fresh.volunteerId });
  }
  return redirects;
}

/**
 * Marks a claim as redirected, once. Picked -> status 'redirected'; held keeps 'held' (so expiry
 * still works) and only gets `redirectedAt`. Returns false if it was already marked or moved on.
 */
export function createMarkRedirected(client: DynamoDBDocumentClient, table: string) {
  return async (claim: Claim, at: Date): Promise<boolean> => {
    const picked = claim.status === 'picked';
    try {
      await client.send(new UpdateCommand({
        TableName: table,
        Key: { PK: `CLAIM#${claim.id}`, SK: 'META' },
        // A picked claim leaves the active-claims index (GSI2); a held one stays until expiry or delivery.
        UpdateExpression: picked ? 'SET #status = :redirected, redirectedAt = :at REMOVE GSI2PK, GSI2SK' : 'SET redirectedAt = :at',
        ConditionExpression: 'attribute_not_exists(redirectedAt) AND #status = :expected',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':at': at.toISOString(), ':expected': claim.status, ...(picked ? { ':redirected': 'redirected' } : {}) },
      }));
      return true;
    } catch (e) {
      if ((e as Error).name === 'ConditionalCheckFailedException') return false;
      throw e;
    }
  };
}

const lambdaDeps = lazy(async (): Promise<FanoutDeps> => {
  const [{ createRepo }, { makeDocClient, TABLE_NAME }, { createPublisher }, expiry, cold] = await Promise.all([
    import('./repo.js'), import('./table.js'), import('./publish-appsync.js'), import('./expiry.js'), import('./cold-check.js'),
  ]);
  const client = makeDocClient();
  const nights = cold.createNightStore(client, TABLE_NAME);
  return {
    repo: createRepo(client, TABLE_NAME),
    publish: createPublisher(),
    markRedirected: createMarkRedirected(client, TABLE_NAME),
    ...(process.env.SCHEDULER_TARGET_ARN ? { scheduleExpiry: expiry.createAwsScheduleExpiry() } : {}),
    context: async () => loadDefaultContext((await nights.latest()) ?? undefined),
  };
});
/** Lambda entry for the DynamoDB Streams event source mapping. */
export async function handler(event: { Records: StreamRecordLike[] }) {
  return onStreamRecords(event.Records, await lambdaDeps());
}
