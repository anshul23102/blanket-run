// BlanketRun repository: the database enforces the claim rules, not app code.
//
// Invariants (each guarded by a DynamoDB condition, never by a read-then-write in Node):
//  - stock `available.<item>` and need `remaining.<item>` never go below 0 (`>= :q` conditions);
//  - two volunteers never get the same units (one TransactWriteItems per claim; conflicts retried);
//  - a retried claim (same claimId) never decrements twice: ClientRequestToken = claimId covers
//    the 10-minute window, and `attribute_not_exists(PK)` on the claim item covers forever after;
//  - expiry restores stock and need exactly once (`#status = :held` condition);
//  - delivery never touches `remaining` (it was already taken at claim time), so a need that was
//    reduced or closed while a volunteer was en route can never be pushed below 0.
//
// Need counters:
//  remaining  = units still needed that nobody is bringing yet (decremented at claim time)
//  delivered  = units delivered by volunteers;  received = units the shelter confirmed
//  claimIds   = string set of every claim made against the need (used by reduceNeed)
// A claim marked `detached` is over-committed after reduceNeed: its units no longer count
// toward the need, so expiring it gives stock back but not need.
import { randomUUID } from 'node:crypto';
import {
  type DynamoDBDocumentClient,
  GetCommand, QueryCommand, UpdateCommand, PutCommand, DeleteCommand, TransactWriteCommand, BatchGetCommand,
} from '@aws-sdk/lib-dynamodb';
import type { Claim, Counts, ItemType, Need, Stock } from '../../core/src/types.js';
import { ITEM_TYPES, holdMinutesFor } from '../../core/src/types.js';
import { keys, gsi, strip, istDate, GSI1, GSI2, ACTIVE_CLAIMS_PK, EVENT_TTL_DAYS } from './table.js';

export class Forbidden extends Error { override name = 'Forbidden'; }
export class NotFound extends Error { override name = 'NotFound'; }
export class Conflict extends Error { override name = 'Conflict'; }
/** The time budget ran out under contention: nothing was changed, the client should retry shortly. */
export class Retryable extends Error { override name = 'Retryable'; }

export type ClaimReason = 'stock' | 'need_closed' | 'need_filled' | 'duplicate' | 'too_many_active';
export type ClaimResult = { ok: true; claim: Claim } | { ok: false; reason: ClaimReason };
export interface ClaimInput {
  claimId: string; volunteerId: string; pointId: string; needId: string; item: ItemType; qty: number; now: Date;
  /** Refuse (reason too_many_active) when the volunteer already has this many claims en route. */
  maxActive?: number;
  /** The phone's clock when the volunteer tapped (offline actions), stored next to the server time. */
  clientAt?: string;
}
export type NeedInput = Omit<Need, 'id' | 'version' | 'createdAt' | 'status'> & { id?: string; priority?: number; needsReview?: boolean; clientAt?: string };
export type NeedRecord = Need & { delivered: Counts; received: Counts; closedReason?: string };
export interface AuditEvent { at: string; type: string; [k: string]: unknown }

export interface Repo {
  /** Absolute stock for a point. Logs stock_set with before/after. */
  putStock(pointId: string, counts: Counts, now?: Date, clientAt?: string): Promise<Stock>;
  getStock(pointId: string): Promise<Stock | null>;
  upsertNeed(need: NeedInput): Promise<NeedRecord>;
  getNeed(needId: string): Promise<NeedRecord | null>;
  closeNeed(needId: string, reason?: string): Promise<NeedRecord>;
  claim(input: ClaimInput): Promise<ClaimResult>;
  getClaim(claimId: string): Promise<Claim | null>;
  markPicked(claimId: string, volunteerId: string, now?: Date, clientAt?: string): Promise<Claim>;
  deliver(claimId: string, volunteerId: string, now: Date, clientAt?: string): Promise<Claim>;
  /** `confirmId` makes a retry a no-op: the same id never adds `received` twice. */
  confirmByShelter(needId: string, receivedCounts: Counts, confirmId?: string, clientAt?: string): Promise<NeedRecord>;
  setNeedReview(needId: string, needsReview: boolean): Promise<NeedRecord>;
  expire(claimId: string, now: Date): Promise<boolean>;
  reduceNeed(needId: string, newRemaining: Counts): Promise<Claim[]>;
  listOpenNeeds(): Promise<NeedRecord[]>;
  listStock(): Promise<Stock[]>;
  listClaimsForVolunteer(volunteerId: string): Promise<Claim[]>;
  events(date: string): Promise<AuditEvent[]>;
  /** Appends one audit event (counts and opaque ids only). `clientAt` is the phone's clock for offline actions. */
  logEvent(type: string, data: Record<string, unknown>, now: Date, clientAt?: string): Promise<void>;
  /** "Delete my data": claims become "deleted-user" and leave the volunteer index; the active-claim counter goes. */
  anonymiseVolunteer(volunteerId: string): Promise<{ claims: number }>;
}

/** Stands in for a deleted volunteer in claim history. */
export const DELETED_USER = 'deleted-user';

/** The DynamoDB repo adds an index-backed list of claims still en route. */
export interface DynamoRepo extends Repo {
  /** Held or picked claims, oldest expiry first. One query on the sparse GSI2 (no scan). */
  listActiveClaims(): Promise<Claim[]>;
  /** Held claims whose hold ended before `now` (GSI2 sorts by expiresAt): the sweeper's work list. */
  listExpiredHolds(now: Date): Promise<Claim[]>;
}

const MAX_TX_ATTEMPTS = 40;
/** A claim under contention gives up after this long (then Retryable, 503 + Retry-After). */
export const CLAIM_BUDGET_MS = 3000;
export interface RepoOptions { claimBudgetMs?: number }
const DAY_S = 86_400;
/** A need nobody touched for this long is long dead (a season is about 120 nights): DynamoDB TTL removes it, so the table and the open-needs list do not grow all winter. Refreshed on every edit. */
const NEED_TTL_DAYS = 45;
/** A closed need is kept this long for the audit trail, then removed. */
const CLOSED_NEED_TTL_DAYS = 14;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const backoff = (attempt: number) => sleep(Math.random() * Math.min(250, 8 * 2 ** Math.min(attempt, 5)));
const epoch = (d: Date) => Math.floor(d.getTime() / 1000);

type Raw = Record<string, any>;
type CancelReason = { Code?: string; Item?: Raw };

function assertItem(item: string): asserts item is ItemType {
  if (!(ITEM_TYPES as readonly string[]).includes(item)) throw new RangeError(`unknown item ${item}`);
}
function assertQty(qty: number) {
  if (!Number.isInteger(qty) || qty <= 0 || qty > 100_000) throw new RangeError(`bad qty ${qty}`);
}
function cleanCounts(c: Counts): Counts {
  const out: Counts = {};
  for (const [k, v] of Object.entries(c)) {
    assertItem(k);
    if (v === undefined) continue;
    if (!Number.isInteger(v) || v < 0) throw new RangeError(`bad count ${k}=${v}`);
    out[k] = v;
  }
  return out;
}
function cancelReasons(e: unknown): CancelReason[] | null {
  const err = e as { name?: string; CancellationReasons?: CancelReason[] };
  return err?.name === 'TransactionCanceledException' ? (err.CancellationReasons ?? []) : null;
}
const isConflictOnly = (rs: CancelReason[]) =>
  rs.some((r) => r?.Code === 'TransactionConflict') && !rs.some((r) => r?.Code === 'ConditionalCheckFailed');
const failedAt = (rs: CancelReason[], i: number) => rs[i]?.Code === 'ConditionalCheckFailed';

const toClaim = (r: Raw): Claim => strip<Claim>(r);
const toNeed = (r: Raw): NeedRecord => strip<NeedRecord>(r);
const toStock = (r: Raw): Stock => strip<Stock>(r, ['GSI1PK']);

export function createRepo(client: DynamoDBDocumentClient, table: string, opts: RepoOptions = {}): DynamoRepo {
  const claimBudgetMs = opts.claimBudgetMs ?? CLAIM_BUDGET_MS;
  const get = async (key: Record<string, string>): Promise<Raw | null> =>
    (await client.send(new GetCommand({ TableName: table, Key: key, ConsistentRead: true }))).Item ?? null;

  const queryAll = async (params: Omit<ConstructorParameters<typeof QueryCommand>[0], 'TableName'>): Promise<Raw[]> => {
    const out: Raw[] = [];
    let ExclusiveStartKey: Record<string, any> | undefined;
    do {
      const r = await client.send(new QueryCommand({ TableName: table, ...params, ExclusiveStartKey }));
      out.push(...(r.Items ?? []));
      ExclusiveStartKey = r.LastEvaluatedKey;
    } while (ExclusiveStartKey);
    return out;
  };

  /** Frees one of a volunteer's active-claim slots; sits in the same transaction as the status change. */
  const releaseActive = (volunteerId: string) => ({
    Update: {
      TableName: table, Key: keys.volActive(volunteerId),
      UpdateExpression: 'SET active = if_not_exists(active, :zero) - :one',
      ExpressionAttributeValues: { ':zero': 0, ':one': 1 },
    },
  });

  const eventPut = (now: Date, type: string, data: Record<string, unknown>, clientAt?: string) => ({
    Put: {
      TableName: table,
      Item: {
        PK: keys.eventPk(istDate(now)), SK: `${now.toISOString()}#${randomUUID()}`,
        entity: 'event', type, at: now.toISOString(), ...data, ...(clientAt ? { clientAt } : {}), ttl: epoch(now) + EVENT_TTL_DAYS * DAY_S,
      },
    },
  });

  // -------- stock --------
  async function putStock(pointId: string, counts: Counts, now: Date = new Date(), clientAt?: string): Promise<Stock> {
    const after = cleanCounts(counts);
    const before = ((await get(keys.stock(pointId)))?.available ?? {}) as Counts; // as read: claims may move it a moment later
    await client.send(new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: table, Key: keys.stock(pointId),
            UpdateExpression: 'SET available = :c, version = if_not_exists(version, :zero) + :one, pointId = :p, entity = :e, GSI1PK = :g1, GSI1SK = :g2',
            ExpressionAttributeValues: { ':c': after, ':zero': 0, ':one': 1, ':p': pointId, ':e': 'stock', ':g1': gsi.stock(pointId).GSI1PK, ':g2': gsi.stock(pointId).GSI1SK },
          },
        },
        eventPut(now, 'stock_set', { pointId, before, after }, clientAt),
      ],
    }));
    return toStock((await get(keys.stock(pointId)))!);
  }
  async function getStock(pointId: string) { const r = await get(keys.stock(pointId)); return r ? toStock(r) : null; }

  // -------- needs --------
  async function getNeedRaw(needId: string) { return get(keys.need(needId)); }
  async function getNeed(needId: string) { const r = await getNeedRaw(needId); return r ? toNeed(r) : null; }

  async function upsertNeed(input: NeedInput): Promise<NeedRecord> {
    const id = input.id ?? randomUUID();
    const remaining = cleanCounts(input.remaining);
    const priority = input.priority ?? 0;
    const now = new Date();
    if (!input.id || !(await getNeedRaw(id))) {
      const item = {
        ...keys.need(id), ...gsi.need('open', priority, id), entity: 'need', priority,
        id, shelterId: input.shelterId, remaining, requested: cleanCounts(input.requested),
        flags: input.flags, peopleTonight: input.peopleTonight, source: input.source,
        status: 'open', version: 1, createdAt: now.toISOString(), delivered: {}, received: {}, ttl: epoch(now) + NEED_TTL_DAYS * DAY_S,
        ...(input.needsReview ? { needsReview: true } : {}),
      };
      try {
        await client.send(new TransactWriteCommand({
          TransactItems: [
            { Put: { TableName: table, Item: item, ConditionExpression: 'attribute_not_exists(PK)' } },
            eventPut(now, 'need_created', { needId: id, shelterId: input.shelterId, counts: remaining, source: input.source }, input.clientAt),
          ],
        }));
        return toNeed(item);
      } catch (e) {
        const rs = cancelReasons(e);
        if (!rs || !failedAt(rs, 0)) throw e; // created concurrently: fall through to update
      }
    }
    // Existing need: update metadata, and treat `remaining` as the new total still needed
    // (including units already en route), exactly like reduceNeed.
    await client.send(new UpdateCommand({
      TableName: table, Key: keys.need(id),
      UpdateExpression: 'SET requested = :rq, flags = :f, peopleTonight = :p, #src = :s, priority = :pr, GSI1SK = :g, needsReview = :nr, version = version + :one, #ttl = :ttl',
      ConditionExpression: 'attribute_exists(PK)',
      ExpressionAttributeNames: { '#src': 'source', '#ttl': 'ttl' },
      ExpressionAttributeValues: {
        ':ttl': epoch(now) + NEED_TTL_DAYS * DAY_S,
        ':rq': cleanCounts(input.requested), ':f': input.flags, ':p': input.peopleTonight, ':s': input.source,
        ':pr': priority, ':g': gsi.need('open', priority, id).GSI1SK, ':one': 1, ':nr': input.needsReview === true,
      },
    }));
    await reduceNeed(id, remaining);
    return (await getNeed(id))!;
  }

  async function closeNeed(needId: string, reason?: string): Promise<NeedRecord> {
    const now = new Date();
    try {
      await client.send(new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: table, Key: keys.need(needId),
              UpdateExpression: 'SET #status = :closed, GSI1PK = :g, closedReason = :r, version = version + :one, #ttl = :ttl',
              ConditionExpression: 'attribute_exists(PK)',
              ExpressionAttributeNames: { '#status': 'status', '#ttl': 'ttl' },
              ExpressionAttributeValues: { ':closed': 'closed', ':g': 'NEEDS#closed', ':r': reason ?? null, ':one': 1, ':ttl': epoch(now) + CLOSED_NEED_TTL_DAYS * DAY_S },
            },
          },
          eventPut(now, 'need_closed', { needId, reason: reason ?? null }),
        ],
      }));
    } catch (e) {
      if (cancelReasons(e) && failedAt(cancelReasons(e)!, 0)) throw new NotFound(`need ${needId}`);
      throw e;
    }
    return (await getNeed(needId))!;
  }

  async function confirmByShelter(needId: string, receivedCounts: Counts, confirmId?: string, clientAt?: string): Promise<NeedRecord> {
    const counts = cleanCounts(receivedCounts);
    const names: Record<string, string> = {};
    const values: Record<string, unknown> = { ':zero': 0, ':one': 1 };
    const sets = Object.entries(counts).map(([k, v], i) => {
      names[`#i${i}`] = k; values[`:v${i}`] = v;
      return `received.#i${i} = if_not_exists(received.#i${i}, :zero) + :v${i}`;
    });
    // A retried confirm (same id) is guarded by a string set on the need: it adds `received` once.
    if (confirmId) values[':cid'] = new Set([confirmId]);
    const now = new Date();
    try {
      await client.send(new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: table, Key: keys.need(needId),
              UpdateExpression: `SET ${[...sets, 'version = version + :one'].join(', ')}${confirmId ? ' ADD confirmIds :cid' : ''}`,
              ConditionExpression: confirmId
                ? 'attribute_exists(PK) AND (attribute_not_exists(confirmIds) OR NOT contains(confirmIds, :cidv))'
                : 'attribute_exists(PK)',
              ...(sets.length ? { ExpressionAttributeNames: names } : {}),
              ExpressionAttributeValues: confirmId ? { ...values, ':cidv': confirmId } : values,
            },
          },
          eventPut(now, 'received', { needId, counts }, clientAt),
        ],
      }));
    } catch (e) {
      if (cancelReasons(e) && failedAt(cancelReasons(e)!, 0)) {
        const existing = await getNeedRaw(needId);
        if (!existing) throw new NotFound(`need ${needId}`);
        if (confirmId) return toNeed(existing); // seen this confirm already: nothing to add
        throw new NotFound(`need ${needId}`);
      }
      throw e;
    }
    return (await getNeed(needId))!;
  }

  async function setNeedReview(needId: string, needsReview: boolean): Promise<NeedRecord> {
    const now = new Date();
    try {
      await client.send(new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: table, Key: keys.need(needId),
              UpdateExpression: 'SET needsReview = :nr, version = version + :one',
              ConditionExpression: 'attribute_exists(PK)',
              ExpressionAttributeValues: { ':nr': needsReview, ':one': 1 },
            },
          },
          eventPut(now, needsReview ? 'need_flagged' : 'need_approved', { needId }),
        ],
      }));
    } catch (e) {
      if (cancelReasons(e) && failedAt(cancelReasons(e)!, 0)) throw new NotFound(`need ${needId}`);
      throw e;
    }
    return (await getNeed(needId))!;
  }

  // -------- claims --------
  async function getClaimRaw(claimId: string) { return get(keys.claim(claimId)); }
  async function getClaim(claimId: string) { const r = await getClaimRaw(claimId); return r ? toClaim(r) : null; }

  /** An existing claim with this id: the same request retried (ok) or someone else's id (duplicate). */
  function existingResult(existing: Raw, input: ClaimInput): ClaimResult {
    const same = existing.volunteerId === input.volunteerId && existing.pointId === input.pointId &&
      existing.needId === input.needId && existing.item === input.item && existing.qty === input.qty;
    return same ? { ok: true, claim: toClaim(existing) } : { ok: false, reason: 'duplicate' };
  }

  async function claim(input: ClaimInput): Promise<ClaimResult> {
    const { claimId, volunteerId, pointId, needId, item, qty, now } = input;
    assertItem(item); assertQty(qty);
    if (!claimId || claimId.length > 64) throw new RangeError('bad claimId');

    const createdAt = now.toISOString();
    const expiresAt = new Date(now.getTime() + holdMinutesFor(item) * 60_000).toISOString();
    const claimItem = {
      ...keys.claim(claimId), ...gsi.volunteer(volunteerId, createdAt, claimId), ...gsi.activeClaim(expiresAt, claimId), entity: 'claim',
      id: claimId, volunteerId, pointId, needId, item, qty, status: 'held' as const, expiresAt, createdAt,
      ttl: epoch(now) + 30 * DAY_S,
    };
    const names = { '#item': item };
    const TransactItems = [
      { // 0: stock
        Update: {
          TableName: table, Key: keys.stock(pointId),
          UpdateExpression: 'SET available.#item = available.#item - :q, version = version + :one',
          ConditionExpression: 'attribute_exists(PK) AND available.#item >= :q',
          ExpressionAttributeNames: names, ExpressionAttributeValues: { ':q': qty, ':one': 1 },
        },
      },
      { // 1: need
        Update: {
          TableName: table, Key: keys.need(needId),
          UpdateExpression: 'SET remaining.#item = remaining.#item - :q, version = version + :one ADD claimIds :cid',
          ConditionExpression: '#status = :open AND remaining.#item >= :q',
          ExpressionAttributeNames: { ...names, '#status': 'status' },
          ExpressionAttributeValues: { ':q': qty, ':one': 1, ':open': 'open', ':cid': new Set([claimId]) },
        },
      },
      { // 2: claim
        Put: { TableName: table, Item: claimItem, ConditionExpression: 'attribute_not_exists(PK)' },
      },
      eventPut(now, 'claimed', { claimId, pointId, needId, item, qty }, input.clientAt), // 3: audit
      { // 4: the volunteer's active-claim counter (the cap is enforced here, inside the transaction)
        Update: {
          TableName: table, Key: keys.volActive(volunteerId),
          UpdateExpression: 'SET active = if_not_exists(active, :zero) + :one',
          ...(input.maxActive ? { ConditionExpression: 'attribute_not_exists(active) OR active < :max' } : {}),
          ExpressionAttributeValues: { ':zero': 0, ':one': 1, ...(input.maxActive ? { ':max': input.maxActive } : {}) },
        },
      },
    ];

    let useToken = true;
    const deadline = Date.now() + claimBudgetMs;
    for (let attempt = 0; ; attempt++) {
      // Contention is retried inside a time budget, not a fixed attempt count: a Lambda slot is
      // never held for long, and the caller gets a retryable error rather than a wrong "no stock".
      if (attempt > 0 && Date.now() >= deadline) throw new Retryable('claim: busy, try again');
      try {
        await client.send(new TransactWriteCommand({ TransactItems, ...(useToken ? { ClientRequestToken: claimId } : {}) }));
        return { ok: true, claim: toClaim(claimItem) };
      } catch (e) {
        const name = (e as Error).name;
        if (name === 'IdempotentParameterMismatchException') {
          // Same claimId within 10 minutes but different parameters (e.g. a retry with a new server clock).
          const existing = await getClaimRaw(claimId);
          if (existing) return existingResult(existing, input);
          useToken = false; // token was used by a request that did not create the claim; the claim-item guard still protects us
          continue;
        }
        if (name === 'TransactionInProgressException' || name === 'TransactionConflictException') {
          await backoff(attempt);
          const existing = await getClaimRaw(claimId);
          if (existing) return existingResult(existing, input);
          continue;
        }
        const rs = cancelReasons(e);
        if (!rs) throw e;
        if (isConflictOnly(rs)) { await backoff(attempt); continue; }

        // A failed condition. A duplicate claim id takes precedence: return the existing claim.
        if (failedAt(rs, 2) || failedAt(rs, 0) || failedAt(rs, 1) || failedAt(rs, 4)) {
          const existing = await getClaimRaw(claimId);
          if (existing) return existingResult(existing, input);
        }
        if (failedAt(rs, 4)) return { ok: false, reason: 'too_many_active' };
        if (failedAt(rs, 1)) {
          // CancellationReasons[].Item is raw AttributeValue JSON (not unmarshalled), so read the need.
          const needItem = await getNeedRaw(needId);
          if (!needItem || needItem.status !== 'open') return { ok: false, reason: 'need_closed' };
          if (!failedAt(rs, 0)) return { ok: false, reason: 'need_filled' };
        }
        if (failedAt(rs, 0)) return { ok: false, reason: 'stock' };
        if (failedAt(rs, 1)) return { ok: false, reason: 'need_filled' };
        // Claim item failed but vanished on read (should not happen): treat as a duplicate.
        if (failedAt(rs, 2)) return { ok: false, reason: 'duplicate' };
        throw e;
      }
    }
  }

  async function markPicked(claimId: string, volunteerId: string, now: Date = new Date(), clientAt?: string): Promise<Claim> {
    const c = await getClaimRaw(claimId);
    if (!c) throw new NotFound(`claim ${claimId}`);
    if (c.volunteerId !== volunteerId) throw new Forbidden('not your claim');
    if (c.status === 'picked') return toClaim(c);
    if (c.status !== 'held') throw new Conflict(`claim is ${c.status}`);
    try {
      // The status change and its audit event are one transaction: a retry that loses the race logs nothing twice.
      await client.send(new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: table, Key: keys.claim(claimId),
              UpdateExpression: 'SET #status = :picked, pickedAt = :now',
              ConditionExpression: '#status = :held AND volunteerId = :me',
              ExpressionAttributeNames: { '#status': 'status' },
              ExpressionAttributeValues: { ':picked': 'picked', ':held': 'held', ':me': volunteerId, ':now': now.toISOString() },
            },
          },
          eventPut(now, 'picked', { claimId, pointId: c.pointId, needId: c.needId, item: c.item, qty: c.qty }, clientAt),
        ],
      }));
      return toClaim({ ...c, status: 'picked', pickedAt: now.toISOString() });
    } catch (e) {
      const rs = cancelReasons(e);
      if (rs && failedAt(rs, 0)) {
        const again = await getClaimRaw(claimId);
        if (again?.status === 'picked') return toClaim(again);
        throw new Conflict(`claim is ${again?.status}`);
      }
      throw e;
    }
  }

  async function deliver(claimId: string, volunteerId: string, now: Date, clientAt?: string): Promise<Claim> {
    const deadline = Date.now() + claimBudgetMs;
    for (let attempt = 0; ; attempt++) {
      if (attempt > 0 && Date.now() >= deadline) throw new Retryable('deliver: busy, try again');
      const c = await getClaimRaw(claimId);
      if (!c) throw new NotFound(`claim ${claimId}`);
      if (c.volunteerId !== volunteerId) throw new Forbidden('not your claim');
      if (c.status === 'delivered') return toClaim(c);
      if (!['held', 'picked', 'redirected'].includes(c.status)) throw new Conflict(`claim is ${c.status}`);
      try {
        await client.send(new TransactWriteCommand({
          TransactItems: [
            {
              Update: {
                TableName: table, Key: keys.claim(claimId),
                UpdateExpression: 'SET #status = :delivered, deliveredAt = :now REMOVE GSI2PK, GSI2SK',
                ConditionExpression: '#status IN (:held, :picked, :redirected) AND volunteerId = :me',
                ExpressionAttributeNames: { '#status': 'status' },
                ExpressionAttributeValues: { ':delivered': 'delivered', ':now': now.toISOString(), ':held': 'held', ':picked': 'picked', ':redirected': 'redirected', ':me': volunteerId },
              },
            },
            { // records the delivery; never touches `remaining`, so a reduced/closed need cannot go negative
              Update: {
                TableName: table, Key: keys.need(c.needId),
                UpdateExpression: 'SET delivered.#item = if_not_exists(delivered.#item, :zero) + :q, version = version + :one',
                ConditionExpression: 'attribute_exists(PK)',
                ExpressionAttributeNames: { '#item': c.item },
                ExpressionAttributeValues: { ':zero': 0, ':q': c.qty, ':one': 1 },
              },
            },
            eventPut(now, 'delivered', { claimId, pointId: c.pointId, needId: c.needId, item: c.item, qty: c.qty, overCommitted: c.detached === true }, clientAt),
            releaseActive(c.volunteerId),
          ],
        }));
        return toClaim({ ...c, status: 'delivered', deliveredAt: now.toISOString() });
      } catch (e) {
        const rs = cancelReasons(e);
        if (!rs) throw e;
        if (failedAt(rs, 1)) throw new NotFound(`need ${c.needId}`);
        await backoff(attempt); // conflict or claim changed underneath us: re-read and decide again
      }
    }
  }

  async function expire(claimId: string, now: Date): Promise<boolean> {
    const nowIso = now.toISOString();
    for (let attempt = 0; attempt < MAX_TX_ATTEMPTS; attempt++) {
      const c = await getClaimRaw(claimId);
      if (!c || c.status !== 'held' || c.expiresAt > nowIso) return false;
      const detached = c.detached === true;
      const names = { '#item': c.item };
      const TransactItems: any[] = [
        {
          Update: {
            TableName: table, Key: keys.claim(claimId),
            UpdateExpression: 'SET #status = :expired REMOVE GSI2PK, GSI2SK',
            ConditionExpression: `#status = :held AND expiresAt <= :now AND ${detached ? 'detached = :true' : 'attribute_not_exists(detached)'}`,
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: { ':expired': 'expired', ':held': 'held', ':now': nowIso, ...(detached ? { ':true': true } : {}) },
          },
        },
        {
          Update: {
            TableName: table, Key: keys.stock(c.pointId),
            UpdateExpression: 'SET available.#item = if_not_exists(available.#item, :zero) + :q, version = version + :one',
            ConditionExpression: 'attribute_exists(PK)',
            ExpressionAttributeNames: names, ExpressionAttributeValues: { ':zero': 0, ':q': c.qty, ':one': 1 },
          },
        },
      ];
      if (!detached) {
        TransactItems.push({
          Update: {
            TableName: table, Key: keys.need(c.needId),
            UpdateExpression: 'SET remaining.#item = if_not_exists(remaining.#item, :zero) + :q, version = version + :one',
            ConditionExpression: 'attribute_exists(PK)',
            ExpressionAttributeNames: names, ExpressionAttributeValues: { ':zero': 0, ':q': c.qty, ':one': 1 },
          },
        });
      }
      TransactItems.push(eventPut(now, 'expired', { claimId, pointId: c.pointId, needId: c.needId, item: c.item, qty: c.qty }));
      if (c.volunteerId !== DELETED_USER) TransactItems.push(releaseActive(c.volunteerId));
      try {
        await client.send(new TransactWriteCommand({ TransactItems }));
        return true;
      } catch (e) {
        if (!cancelReasons(e)) throw e;
        await backoff(attempt); // picked/delivered/detached meanwhile, or a conflict: re-read
      }
    }
    throw new Conflict('expire: too much contention, try again');
  }

  async function batchGetClaims(ids: string[]): Promise<Raw[]> {
    const out: Raw[] = [];
    for (let i = 0; i < ids.length; i += 100) {
      let req: Record<string, any> | undefined = {
        [table]: { Keys: ids.slice(i, i + 100).map((id) => keys.claim(id)), ConsistentRead: true },
      };
      for (let tries = 0; req && Object.keys(req).length && tries < 10; tries++) {
        const r: { Responses?: Record<string, Raw[]>; UnprocessedKeys?: Record<string, any> } =
          await client.send(new BatchGetCommand({ RequestItems: req }));
        out.push(...(r.Responses?.[table] ?? []));
        req = r.UnprocessedKeys && Object.keys(r.UnprocessedKeys).length ? r.UnprocessedKeys : undefined;
        if (req) await backoff(tries);
      }
    }
    return out;
  }

  /**
   * Sets each item's new total still needed (counting units already en route). When held or picked
   * claims exceed that total, the newest are detached and returned as redirect candidates.
   * Candidates detached earlier and still en route are returned again, so callers can retry.
   */
  async function reduceNeed(needId: string, newRemaining: Counts): Promise<Claim[]> {
    const targets = cleanCounts(newRemaining);
    for (let attempt = 0; attempt < MAX_TX_ATTEMPTS; attempt++) {
      const need = await getNeedRaw(needId);
      if (!need) throw new NotFound(`need ${needId}`);
      const ids = need.claimIds ? [...(need.claimIds as Set<string>)] : [];
      const active = (await batchGetClaims(ids))
        .filter((c) => c.status === 'held' || c.status === 'picked')
        .sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id < b.id ? -1 : 1));
      const alreadyDetached = active.filter((c) => c.detached === true);
      const newlyDetached: Raw[] = [];
      const names: Record<string, string> = {};
      const values: Record<string, unknown> = { ':one': 1, ':v': need.version };
      const sets: string[] = [];

      Object.entries(targets).forEach(([item, target], i) => {
        const enRoute = active.filter((c) => c.item === item && c.detached !== true);
        let total = enRoute.reduce((s, c) => s + c.qty, 0);
        for (let j = enRoute.length - 1; j >= 0 && total > target!; j--) {
          newlyDetached.push(enRoute[j]!);
          total -= enRoute[j]!.qty;
        }
        names[`#i${i}`] = item; values[`:r${i}`] = target! - total;
        sets.push(`remaining.#i${i} = :r${i}`);
      });

      const TransactItems: any[] = [
        {
          Update: {
            TableName: table, Key: keys.need(needId),
            UpdateExpression: `SET ${[...sets, 'version = version + :one'].join(', ')}`,
            ConditionExpression: 'version = :v',
            ...(sets.length ? { ExpressionAttributeNames: names } : {}),
            ExpressionAttributeValues: values,
          },
        },
        ...newlyDetached.map((c) => ({
          Update: {
            TableName: table, Key: keys.claim(c.id),
            UpdateExpression: 'SET detached = :true',
            ConditionExpression: '#status IN (:held, :picked) AND attribute_not_exists(detached)',
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: { ':true': true, ':held': 'held', ':picked': 'picked' },
          },
        })),
        eventPut(new Date(), 'need_reduced', { needId, counts: targets, redirect: newlyDetached.map((c) => c.id) }),
      ];
      if (TransactItems.length > 100) throw new Conflict('reduceNeed: too many claims to detach at once');
      try {
        await client.send(new TransactWriteCommand({ TransactItems }));
        return [...alreadyDetached, ...newlyDetached].map((c) => toClaim({ ...c, detached: true }));
      } catch (e) {
        if (!cancelReasons(e)) throw e;
        await backoff(attempt); // the need or a claim changed underneath us: recompute
      }
    }
    throw new Conflict('reduceNeed: too much contention, try again');
  }

  // -------- lists --------
  const listOpenNeeds = async () =>
    (await queryAll({ IndexName: GSI1, KeyConditionExpression: 'GSI1PK = :p', ExpressionAttributeValues: { ':p': 'NEEDS#open' }, ScanIndexForward: false })).map(toNeed);
  const listStock = async () =>
    (await queryAll({ IndexName: GSI1, KeyConditionExpression: 'GSI1PK = :p', ExpressionAttributeValues: { ':p': 'STOCK' } })).map(toStock);
  const listClaimsForVolunteer = async (volunteerId: string) =>
    (await queryAll({ IndexName: GSI1, KeyConditionExpression: 'GSI1PK = :p', ExpressionAttributeValues: { ':p': `VOL#${volunteerId}` } })).map(toClaim);
  const listActiveClaims = async () =>
    (await queryAll({
      IndexName: GSI2, KeyConditionExpression: 'GSI2PK = :p',
      // Safety net: an item whose status moved on without its GSI2 keys being removed.
      FilterExpression: '#status IN (:held, :picked)',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: { ':p': ACTIVE_CLAIMS_PK, ':held': 'held', ':picked': 'picked' },
    })).map(toClaim);
  const listExpiredHolds = async (now: Date) =>
    (await queryAll({
      IndexName: GSI2, KeyConditionExpression: 'GSI2PK = :p AND GSI2SK < :now',
      FilterExpression: '#status = :held',
      ExpressionAttributeNames: { '#status': 'status' },
      // '~' sorts after every id character, so `<now~` includes claims expiring at this exact instant.
      ExpressionAttributeValues: { ':p': ACTIVE_CLAIMS_PK, ':now': `${now.toISOString()}~`, ':held': 'held' },
    })).map(toClaim);
  async function logEvent(type: string, data: Record<string, unknown>, now: Date, clientAt?: string): Promise<void> {
    const put = eventPut(now, type, { ...data, ...(clientAt ? { clientAt } : {}) }).Put;
    await client.send(new PutCommand(put));
  }

  async function anonymiseVolunteer(volunteerId: string): Promise<{ claims: number }> {
    const mine = await queryAll({ IndexName: GSI1, KeyConditionExpression: 'GSI1PK = :p', ExpressionAttributeValues: { ':p': `VOL#${volunteerId}` } });
    for (const c of mine) {
      // Same claim, no person: stock and need accounting is untouched, the volunteer index entry is dropped.
      await client.send(new UpdateCommand({
        TableName: table, Key: keys.claim(c.id as string),
        UpdateExpression: 'SET volunteerId = :d REMOVE GSI1PK, GSI1SK',
        ConditionExpression: 'volunteerId = :v',
        ExpressionAttributeValues: { ':d': DELETED_USER, ':v': volunteerId },
      })).catch((e) => { if ((e as Error).name !== 'ConditionalCheckFailedException') throw e; });
    }
    await client.send(new DeleteCommand({ TableName: table, Key: keys.volActive(volunteerId) }));
    return { claims: mine.length };
  }

  const events = async (date: string) =>
    (await queryAll({ KeyConditionExpression: 'PK = :p', ExpressionAttributeValues: { ':p': keys.eventPk(date) }, ConsistentRead: true }))
      .map((e) => strip<AuditEvent>(e));

  return {
    putStock, getStock, upsertNeed, getNeed, closeNeed, claim, getClaim, markPicked, deliver,
    confirmByShelter, setNeedReview, expire, reduceNeed, listOpenNeeds, listStock, listClaimsForVolunteer, listActiveClaims, listExpiredHolds, events,
    logEvent, anonymiseVolunteer,
  };
}
