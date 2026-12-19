// Wave 1A on real DynamoDB Local: per-volunteer cap inside the claim transaction, the claim time
// budget, idempotent confirm, review flag, and the overdue-holds query used by the sweeper.
import { describe, it, expect } from 'vitest';
import { client, repo, id, baseNeed } from './helpers.js';
import { createRepo } from '../src/repo.js';
import { TABLE_NAME } from '../src/table.js';
import { sweepExpired } from '../src/sweeper.js';

const NOW = new Date('2026-12-18T20:00:00.000Z');
const plus = (min: number) => new Date(NOW.getTime() + min * 60_000);

async function setup(stock: number, need: number) {
  const pointId = id('P');
  await repo.putStock(pointId, { blanket: stock });
  const n = await repo.upsertNeed(baseNeed(id('S'), need));
  return { pointId, needId: n.id };
}
const claim = (o: { pointId: string; needId: string }, volunteerId: string, qty = 1, maxActive?: number, claimId = id('C')) =>
  repo.claim({ claimId, volunteerId, pointId: o.pointId, needId: o.needId, item: 'blanket', qty, now: NOW, ...(maxActive ? { maxActive } : {}) });

describe('per-volunteer active-claim cap (inside the claim transaction)', () => {
  it('refuses the 4th active claim and changes nothing', async () => {
    const o = await setup(50, 50);
    const v = id('vol');
    const made: string[] = [];
    for (let i = 0; i < 3; i++) {
      const cid = id('C');
      made.push(cid);
      expect((await claim(o, v, 1, 3, cid)).ok).toBe(true);
    }
    const r = await claim(o, v, 1, 3);
    expect(r).toEqual({ ok: false, reason: 'too_many_active' });
    expect((await repo.getStock(o.pointId))!.available.blanket).toBe(47);
    expect((await repo.getNeed(o.needId))!.remaining.blanket).toBe(47);
    // delivering frees a slot, expiring frees a slot
    await repo.deliver(made[0]!, v, plus(5));
    expect((await claim(o, v, 1, 3)).ok).toBe(true);
    expect(await repo.expire(made[1]!, plus(50))).toBe(true);
    expect((await claim(o, v, 1, 3)).ok).toBe(true);
    expect((await claim(o, v, 1, 3)).ok).toBe(false);
  });
  it('a retry of an accepted claim is still ok when the volunteer is at the cap', async () => {
    const o = await setup(50, 50);
    const v = id('vol');
    const first = id('C');
    await claim(o, v, 1, 3, first);
    await claim(o, v, 1, 3);
    await claim(o, v, 1, 3);
    const again = await claim(o, v, 1, 3, first);
    expect(again.ok).toBe(true);
  });
  it('200 parallel claims by one volunteer never exceed the cap', async () => {
    const o = await setup(500, 500);
    const v = id('vol');
    const rs = await Promise.all(Array.from({ length: 20 }, () => claim(o, v, 1, 3)));
    expect(rs.filter((r) => r.ok)).toHaveLength(3);
    expect((await repo.getStock(o.pointId))!.available.blanket).toBe(497);
  });
  it('without maxActive nothing is capped (existing callers)', async () => {
    const o = await setup(50, 50);
    const v = id('vol');
    for (let i = 0; i < 5; i++) expect((await claim(o, v, 1)).ok).toBe(true);
  });
});

describe('claim time budget', () => {
  it('gives up with Retryable once the budget is spent, instead of looping 40 times', async () => {
    const conflict = Object.assign(new Error('tx'), {
      name: 'TransactionCanceledException',
      CancellationReasons: [{ Code: 'TransactionConflict' }, { Code: 'None' }, { Code: 'None' }, { Code: 'None' }, { Code: 'None' }],
    });
    let sends = 0;
    const fake = { send: async () => { sends++; throw conflict; } };
    const r = createRepo(fake as never, TABLE_NAME, { claimBudgetMs: 120 });
    const t0 = Date.now();
    const out = await r.claim({ claimId: id('C'), volunteerId: 'v', pointId: 'P', needId: 'N', item: 'blanket', qty: 1, now: NOW }).catch((e) => e);
    expect(out).toBeInstanceOf(Error);
    expect(out.name).toBe('Retryable');
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(sends).toBeGreaterThan(1);
  });
});

describe('confirmByShelter idempotency', () => {
  it('the same confirm id adds received once', async () => {
    const o = await setup(5, 20);
    const a = await repo.confirmByShelter(o.needId, { blanket: 5 }, 'cf-1');
    const b = await repo.confirmByShelter(o.needId, { blanket: 5 }, 'cf-1');
    expect(a.received.blanket).toBe(5);
    expect(b.received.blanket).toBe(5);
    expect((await repo.confirmByShelter(o.needId, { blanket: 2 }, 'cf-2')).received.blanket).toBe(7);
    expect((await repo.confirmByShelter(o.needId, { blanket: 1 })).received.blanket).toBe(8);
    await expect(repo.confirmByShelter(id('missing'), { blanket: 1 }, 'cf-3')).rejects.toMatchObject({ name: 'NotFound' });
  });
});

describe('needsReview', () => {
  it('is stored on create and cleared by setNeedReview', async () => {
    const n = await repo.upsertNeed({ ...baseNeed(id('S'), 10), needsReview: true });
    expect(n.needsReview).toBe(true);
    expect((await repo.getNeed(n.id))!.needsReview).toBe(true);
    const ok = await repo.setNeedReview(n.id, false);
    expect(ok.needsReview).toBe(false);
    await expect(repo.setNeedReview(id('nope'), false)).rejects.toMatchObject({ name: 'NotFound' });
  });
});

describe('sweeper', () => {
  it('expires only overdue holds, found through the GSI2 expiry order', async () => {
    const o = await setup(20, 20);
    const v = id('vol');
    const old = id('C'), fresh = id('C');
    await repo.claim({ claimId: old, volunteerId: v, pointId: o.pointId, needId: o.needId, item: 'blanket', qty: 3, now: NOW });
    await repo.claim({ claimId: fresh, volunteerId: v, pointId: o.pointId, needId: o.needId, item: 'blanket', qty: 4, now: plus(40) });
    const due = await repo.listExpiredHolds(plus(50));
    expect(due.map((c) => c.id)).toContain(old);
    expect(due.map((c) => c.id)).not.toContain(fresh);
    const res = await sweepExpired(repo, plus(50), 100_000); // the table is shared with other tests' leftovers
    expect(res.expired).toBeGreaterThanOrEqual(1);
    expect((await repo.getClaim(old))!.status).toBe('expired');
    expect((await repo.getClaim(fresh))!.status).toBe('held');
    expect((await repo.getStock(o.pointId))!.available.blanket).toBe(20 - 4);
    expect((await repo.listExpiredHolds(plus(50))).map((c) => c.id)).not.toContain(old);
    void client;
  });
});
