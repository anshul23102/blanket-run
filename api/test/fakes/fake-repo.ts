// In-memory Repo for HTTP unit tests. Mirrors the rules of api/src/repo.ts closely enough
// for routing and authorisation tests; the real atomicity is tested in repo/race tests.
import { randomUUID } from 'node:crypto';
import type { Claim, Counts, ItemType, Stock } from '../../../core/src/types.js';
import { holdMinutesFor } from '../../../core/src/types.js';
import {
  Forbidden, NotFound, Conflict,
  type Repo, type NeedInput, type NeedRecord, type ClaimInput, type ClaimResult, type AuditEvent,
} from '../../src/repo.js';

const istDate = (d: Date) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);

export interface FakeRepo extends Repo {
  stocks: Map<string, Stock>;
  needs: Map<string, NeedRecord>;
  claims: Map<string, Claim>;
  log: AuditEvent[];
  listExpiredHolds(now: Date): Promise<Claim[]>;
}

/** `clock` stamps need/close/receive events (the real repo uses wall time; tests pin it). */
export function createFakeRepo(clock: () => Date = () => new Date()): FakeRepo {
  const stocks = new Map<string, Stock>();
  const needs = new Map<string, NeedRecord>();
  const claims = new Map<string, Claim>();
  const log: AuditEvent[] = [];
  const event = (now: Date, type: string, data: Record<string, unknown>) => log.push({ at: now.toISOString(), type, ...data });
  const copy = <T>(x: T): T => structuredClone(x);
  const confirmedIds = new Set<string>();

  const repo: FakeRepo = {
    stocks, needs, claims, log,

    async putStock(pointId, counts, now = clock(), clientAt) {
      const prev = stocks.get(pointId);
      const s: Stock = { pointId, available: { ...counts }, version: (prev?.version ?? 0) + 1 };
      stocks.set(pointId, s);
      event(now, 'stock_set', { pointId, before: { ...(prev?.available ?? {}) }, after: { ...counts }, ...(clientAt ? { clientAt } : {}) });
      return copy(s);
    },
    async getStock(pointId) { const s = stocks.get(pointId); return s ? copy(s) : null; },

    async upsertNeed(input: NeedInput) {
      const id = input.id ?? randomUUID();
      const now = clock();
      const existing = needs.get(id);
      if (!existing) {
        const n: NeedRecord = {
          id, shelterId: input.shelterId, remaining: { ...input.remaining }, requested: { ...input.requested },
          flags: { ...input.flags }, peopleTonight: input.peopleTonight, source: input.source,
          status: 'open', version: 1, createdAt: now.toISOString(), delivered: {}, received: {},
          ...(input.needsReview ? { needsReview: true } : {}),
        };
        needs.set(id, n);
        event(now, 'need_created', { needId: id, shelterId: input.shelterId, counts: input.remaining, source: input.source, ...(input.clientAt ? { clientAt: input.clientAt } : {}) });
        return copy(n);
      }
      Object.assign(existing, {
        requested: { ...input.requested }, flags: { ...input.flags }, peopleTonight: input.peopleTonight,
        source: input.source, version: existing.version + 1, needsReview: input.needsReview === true,
      });
      await repo.reduceNeed(id, input.remaining);
      return copy(needs.get(id)!);
    },
    async getNeed(id) { const n = needs.get(id); return n ? copy(n) : null; },

    async closeNeed(id, reason) {
      const n = needs.get(id);
      if (!n) throw new NotFound(`need ${id}`);
      n.status = 'closed'; n.version++;
      if (reason !== undefined) n.closedReason = reason;
      event(clock(), 'need_closed', { needId: id, reason: reason ?? null });
      return copy(n);
    },

    async claim(input: ClaimInput): Promise<ClaimResult> {
      const { claimId, volunteerId, pointId, needId, item, qty, now } = input;
      const existing = claims.get(claimId);
      if (existing) {
        const same = existing.volunteerId === volunteerId && existing.pointId === pointId &&
          existing.needId === needId && existing.item === item && existing.qty === qty;
        return same ? { ok: true, claim: copy(existing) } : { ok: false, reason: 'duplicate' };
      }
      if (input.maxActive) {
        const active = [...claims.values()].filter((c) => c.volunteerId === volunteerId && ['held', 'picked', 'redirected'].includes(c.status)).length;
        if (active >= input.maxActive) return { ok: false, reason: 'too_many_active' };
      }
      const s = stocks.get(pointId);
      if (!s || (s.available[item] ?? 0) < qty) return { ok: false, reason: 'stock' };
      const n = needs.get(needId);
      if (!n || n.status !== 'open') return { ok: false, reason: 'need_closed' };
      if ((n.remaining[item] ?? 0) < qty) return { ok: false, reason: 'need_filled' };
      s.available[item] = (s.available[item] ?? 0) - qty; s.version++;
      n.remaining[item] = (n.remaining[item] ?? 0) - qty; n.version++;
      const c: Claim = {
        id: claimId, volunteerId, pointId, needId, item, qty, status: 'held',
        createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + holdMinutesFor(input.item) * 60_000).toISOString(),
      };
      claims.set(claimId, c);
      event(now, 'claimed', { claimId, pointId, needId, item, qty, ...(input.clientAt ? { clientAt: input.clientAt } : {}) });
      return { ok: true, claim: copy(c) };
    },
    async getClaim(id) { const c = claims.get(id); return c ? copy(c) : null; },

    async markPicked(claimId, volunteerId, now = clock(), clientAt) {
      const c = claims.get(claimId);
      if (!c) throw new NotFound(`claim ${claimId}`);
      if (c.volunteerId !== volunteerId) throw new Forbidden('not your claim');
      if (c.status === 'picked') return copy(c);
      if (c.status !== 'held') throw new Conflict(`claim is ${c.status}`);
      c.status = 'picked';
      event(now, 'picked', { claimId, pointId: c.pointId, needId: c.needId, item: c.item, qty: c.qty, ...(clientAt ? { clientAt } : {}) });
      return copy(c);
    },

    async deliver(claimId, volunteerId, now, clientAt) {
      const c = claims.get(claimId);
      if (!c) throw new NotFound(`claim ${claimId}`);
      if (c.volunteerId !== volunteerId) throw new Forbidden('not your claim');
      if (c.status === 'delivered') return copy(c);
      if (!['held', 'picked', 'redirected'].includes(c.status)) throw new Conflict(`claim is ${c.status}`);
      c.status = 'delivered';
      const n = needs.get(c.needId);
      if (n) n.delivered[c.item] = (n.delivered[c.item] ?? 0) + c.qty;
      event(now, 'delivered', { claimId, pointId: c.pointId, needId: c.needId, item: c.item, qty: c.qty, overCommitted: false, ...(clientAt ? { clientAt } : {}) });
      return copy(c);
    },

    async confirmByShelter(needId, received: Counts, confirmId?: string, clientAt?: string) {
      const n = needs.get(needId);
      if (!n) throw new NotFound(`need ${needId}`);
      if (confirmId) {
        if (confirmedIds.has(`${needId}:${confirmId}`)) return copy(n);
        confirmedIds.add(`${needId}:${confirmId}`);
      }
      for (const [k, v] of Object.entries(received)) n.received[k as ItemType] = (n.received[k as ItemType] ?? 0) + (v ?? 0);
      n.version++;
      event(clock(), 'received', { needId, counts: received, ...(clientAt ? { clientAt } : {}) });
      return copy(n);
    },

    async expire(claimId, now) {
      const c = claims.get(claimId);
      if (!c || c.status !== 'held' || c.expiresAt > now.toISOString()) return false;
      c.status = 'expired';
      const s = stocks.get(c.pointId); if (s) s.available[c.item] = (s.available[c.item] ?? 0) + c.qty;
      const n = needs.get(c.needId); if (n) n.remaining[c.item] = (n.remaining[c.item] ?? 0) + c.qty;
      return true;
    },

    async reduceNeed(needId, newRemaining) {
      const n = needs.get(needId);
      if (!n) throw new NotFound(`need ${needId}`);
      const over: Claim[] = [];
      for (const [k, target] of Object.entries(newRemaining) as [ItemType, number][]) {
        const live = [...claims.values()].filter((c) => c.needId === needId && c.item === k && (c.status === 'held' || c.status === 'picked'));
        let enRoute = live.reduce((a, c) => a + c.qty, 0);
        for (const c of live.reverse()) { if (enRoute <= target) break; over.push(copy(c)); enRoute -= c.qty; }
        n.remaining[k] = Math.max(0, target - enRoute);
      }
      return over;
    },

    async setNeedReview(needId, needsReview) {
      const n = needs.get(needId);
      if (!n) throw new NotFound(`need ${needId}`);
      n.needsReview = needsReview; n.version++;
      return copy(n);
    },
    async listExpiredHolds(now: Date) {
      return [...claims.values()].filter((c) => c.status === 'held' && c.expiresAt < now.toISOString()).map(copy);
    },
    async listOpenNeeds() { return [...needs.values()].filter((n) => n.status === 'open').map(copy); },
    async listStock() { return [...stocks.values()].map(copy); },
    async listClaimsForVolunteer(v) { return [...claims.values()].filter((c) => c.volunteerId === v).map(copy); },
    async logEvent(type, data, now, clientAt) { event(now, type, { ...data, ...(clientAt ? { clientAt } : {}) }); },
    async anonymiseVolunteer(volunteerId) {
      let n = 0;
      for (const c of claims.values()) if (c.volunteerId === volunteerId) { c.volunteerId = 'deleted-user'; n++; }
      return { claims: n };
    },
    async events(date) { return log.filter((e) => istDate(new Date(e.at)) === date).map(copy); },
  };
  return repo;
}
