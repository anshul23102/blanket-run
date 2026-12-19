// In-memory Repo for the fanout / expiry / cold-check unit tests (no DynamoDB).
// Mirrors the counter semantics of api/src/repo.ts closely enough for these tests:
//  - claim() decrements both stock.available and need.remaining;
//  - reduceNeed(needId, totals) treats `totals` as "still needed incl. units en route",
//    detaches the newest held/picked claims that no longer fit, and returns every detached
//    claim still en route (so callers can retry);
//  - expire() restores stock, and need only when the claim was not detached.
// Methods the tests never use throw, so an accidental dependency shows up loudly.
import type { Claim, Counts, Stock } from '../../../core/src/types.js';
import { ITEM_TYPES } from '../../../core/src/types.js';
import type { ClaimInput, ClaimResult, NeedInput, NeedRecord, Repo } from '../../src/repo.js';

type FakeClaim = Claim & { detached?: boolean; redirectedAt?: string };

export interface FanoutFakeRepo extends Repo {
  needs: Map<string, NeedRecord & { claimIds: Set<string> }>;
  stock: Map<string, Stock>;
  claims: Map<string, FakeClaim>;
  calls: { reduceNeed: Array<{ needId: string; totals: Counts }>; expire: string[] };
  logged: Array<{ type: string; at: string; [k: string]: unknown }>;
}

const notUsed = (name: string) => () => { throw new Error(`fanout-fake-repo: ${name} not implemented`); };

export function createFanoutFakeRepo(): FanoutFakeRepo {
  const needs = new Map<string, NeedRecord & { claimIds: Set<string> }>();
  const stock = new Map<string, Stock>();
  const claims = new Map<string, FakeClaim>();
  const logged: FanoutFakeRepo['logged'] = [];
  const calls = { reduceNeed: [] as Array<{ needId: string; totals: Counts }>, expire: [] as string[] };
  const clone = <T>(x: T): T => structuredClone(x);

  async function putStock(pointId: string, counts: Counts): Promise<Stock> {
    const prev = stock.get(pointId);
    const s = { pointId, available: { ...counts }, version: (prev?.version ?? 0) + 1 };
    stock.set(pointId, s);
    return clone(s);
  }

  async function upsertNeed(input: NeedInput): Promise<NeedRecord> {
    const id = input.id ?? `need-${needs.size + 1}`;
    const n = {
      id, shelterId: input.shelterId, remaining: { ...input.remaining }, requested: { ...input.requested },
      flags: { ...input.flags }, peopleTonight: input.peopleTonight, source: input.source,
      status: 'open' as const, version: 1, createdAt: new Date(0).toISOString(),
      delivered: {}, received: {}, claimIds: new Set<string>(),
    };
    needs.set(id, n);
    const { claimIds: _c, ...rest } = n;
    return clone(rest);
  }

  async function claim(input: ClaimInput): Promise<ClaimResult> {
    const s = stock.get(input.pointId);
    const n = needs.get(input.needId);
    if (claims.has(input.claimId)) return { ok: true, claim: clone(claims.get(input.claimId)!) };
    if (!s || (s.available[input.item] ?? 0) < input.qty) return { ok: false, reason: 'stock' };
    if (!n || n.status !== 'open') return { ok: false, reason: 'need_closed' };
    if ((n.remaining[input.item] ?? 0) < input.qty) return { ok: false, reason: 'need_filled' };
    s.available[input.item] = (s.available[input.item] ?? 0) - input.qty;
    n.remaining[input.item] = (n.remaining[input.item] ?? 0) - input.qty;
    n.claimIds.add(input.claimId);
    const c: FakeClaim = {
      id: input.claimId, volunteerId: input.volunteerId, pointId: input.pointId, needId: input.needId,
      item: input.item, qty: input.qty, status: 'held', createdAt: input.now.toISOString(),
      expiresAt: new Date(input.now.getTime() + 45 * 60_000).toISOString(),
    };
    claims.set(c.id, c);
    return { ok: true, claim: clone(c) };
  }

  async function reduceNeed(needId: string, totals: Counts): Promise<Claim[]> {
    calls.reduceNeed.push({ needId, totals: { ...totals } });
    const n = needs.get(needId);
    if (!n) throw new Error(`need ${needId} not found`);
    const active = [...n.claimIds].map((id) => claims.get(id)!)
      .filter((c) => c.status === 'held' || c.status === 'picked')
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    const already = active.filter((c) => c.detached);
    const fresh: FakeClaim[] = [];
    for (const item of ITEM_TYPES) {
      const target = totals[item];
      if (target === undefined) continue;
      const enRoute = active.filter((c) => c.item === item && !c.detached);
      let total = enRoute.reduce((s, c) => s + c.qty, 0);
      for (let j = enRoute.length - 1; j >= 0 && total > target; j--) {
        fresh.push(enRoute[j]!);
        total -= enRoute[j]!.qty;
      }
      n.remaining[item] = target - total;
    }
    for (const c of fresh) c.detached = true;
    n.version += 1;
    return [...already, ...fresh].map((c) => {
      const { detached: _d, ...rest } = c;
      return clone(rest);
    });
  }

  async function expire(claimId: string, now: Date): Promise<boolean> {
    calls.expire.push(claimId);
    const c = claims.get(claimId);
    if (!c || c.status !== 'held' || c.expiresAt > now.toISOString()) return false;
    c.status = 'expired';
    const s = stock.get(c.pointId)!;
    s.available[c.item] = (s.available[c.item] ?? 0) + c.qty;
    if (!c.detached) {
      const n = needs.get(c.needId)!;
      n.remaining[c.item] = (n.remaining[c.item] ?? 0) + c.qty;
    }
    return true;
  }

  const strip = (n: NeedRecord & { claimIds: Set<string> }): NeedRecord => {
    const { claimIds: _c, ...rest } = n;
    return clone(rest);
  };

  return {
    needs, stock, claims, calls,
    putStock,
    getStock: async (id) => (stock.has(id) ? clone(stock.get(id)!) : null),
    upsertNeed,
    getNeed: async (id) => (needs.has(id) ? strip(needs.get(id)!) : null),
    closeNeed: async (id) => { const n = needs.get(id)!; n.status = 'closed'; return strip(n); },
    claim,
    getClaim: async (id) => {
      const c = claims.get(id);
      if (!c) return null;
      const { detached: _d, ...rest } = c;
      return clone(rest);
    },
    markPicked: async (id) => { const c = claims.get(id)!; c.status = 'picked'; return clone(c); },
    deliver: notUsed('deliver'),
    confirmByShelter: notUsed('confirmByShelter'),
    setNeedReview: notUsed('setNeedReview'),
    expire,
    reduceNeed,
    listOpenNeeds: async () => [...needs.values()].filter((n) => n.status === 'open').map(strip),
    listStock: async () => [...stock.values()].map((s) => clone(s)),
    listClaimsForVolunteer: async (v) => [...claims.values()].filter((c) => c.volunteerId === v).map((c) => clone(c)),
    events: notUsed('events'),
    logged,
    logEvent: async (type, data, now) => { logged.push({ type, at: now.toISOString(), ...data }); },
    anonymiseVolunteer: async () => ({ claims: 0 }),
  };
}
