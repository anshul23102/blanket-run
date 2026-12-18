import { describe, it, expect } from 'vitest';
import { repo, id, baseNeed } from './helpers.js';
import { Forbidden } from '../src/repo.js';

const NOW = new Date('2026-12-18T20:00:00.000Z');
const plus = (min: number) => new Date(NOW.getTime() + min * 60_000);

async function setup(stock: number, need: number) {
  const pointId = id('P');
  await repo.putStock(pointId, { blanket: stock });
  const n = await repo.upsertNeed(baseNeed(id('S'), need));
  return { pointId, needId: n.id };
}

describe('repo', () => {
  it('a claim decrements both stock and need', async () => {
    const { pointId, needId } = await setup(20, 30);
    const r = await repo.claim({ claimId: id('C'), volunteerId: 'v1', pointId, needId, item: 'blanket', qty: 8, now: NOW });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.status).toBe('held');
      expect(r.claim.expiresAt).toBe(plus(45).toISOString());
    }
    expect((await repo.getStock(pointId))!.available.blanket).toBe(12);
    expect((await repo.getNeed(needId))!.remaining.blanket).toBe(22);
  });

  it('claiming more than stock fails with reason stock and changes nothing', async () => {
    const { pointId, needId } = await setup(5, 30);
    const claimId = id('C');
    const r = await repo.claim({ claimId, volunteerId: 'v1', pointId, needId, item: 'blanket', qty: 6, now: NOW });
    expect(r).toEqual({ ok: false, reason: 'stock' });
    expect((await repo.getStock(pointId))!.available.blanket).toBe(5);
    expect((await repo.getNeed(needId))!.remaining.blanket).toBe(30);
    expect(await repo.getClaim(claimId)).toBeNull();
  });

  it('claiming an item the point has never stocked fails with reason stock', async () => {
    const { pointId, needId } = await setup(5, 30);
    const r = await repo.claim({ claimId: id('C'), volunteerId: 'v1', pointId, needId, item: 'socks', qty: 1, now: NOW });
    expect(r).toEqual({ ok: false, reason: 'stock' });
  });

  it('claiming more than the remaining need fails with need_filled', async () => {
    const { pointId, needId } = await setup(50, 4);
    const r = await repo.claim({ claimId: id('C'), volunteerId: 'v1', pointId, needId, item: 'blanket', qty: 5, now: NOW });
    expect(r).toEqual({ ok: false, reason: 'need_filled' });
    expect((await repo.getStock(pointId))!.available.blanket).toBe(50);
  });

  it('claiming against a closed need fails with need_closed', async () => {
    const { pointId, needId } = await setup(20, 30);
    await repo.closeNeed(needId);
    const r = await repo.claim({ claimId: id('C'), volunteerId: 'v1', pointId, needId, item: 'blanket', qty: 1, now: NOW });
    expect(r).toEqual({ ok: false, reason: 'need_closed' });
    expect((await repo.getStock(pointId))!.available.blanket).toBe(20);
  });

  it('the same claimId claimed twice: one decrement, same claim returned', async () => {
    const { pointId, needId } = await setup(20, 30);
    const input = { claimId: id('C'), volunteerId: 'v1', pointId, needId, item: 'blanket' as const, qty: 5, now: NOW };
    const a = await repo.claim(input);
    const b = await repo.claim(input);
    // a retry after the 10-minute ClientRequestToken window, with a different server clock
    const c = await repo.claim({ ...input, now: plus(30) });
    expect(a.ok && b.ok && c.ok).toBe(true);
    if (a.ok && b.ok && c.ok) {
      expect(b.claim).toEqual(a.claim);
      expect(c.claim).toEqual(a.claim);
    }
    expect((await repo.getStock(pointId))!.available.blanket).toBe(15);
    expect((await repo.getNeed(needId))!.remaining.blanket).toBe(25);
  });

  it('the same claimId sent twice in parallel decrements once', async () => {
    const { pointId, needId } = await setup(20, 30);
    const input = { claimId: id('C'), volunteerId: 'v1', pointId, needId, item: 'blanket' as const, qty: 5, now: NOW };
    const rs = await Promise.all([repo.claim(input), repo.claim(input), repo.claim(input)]);
    expect(rs.every((r) => r.ok)).toBe(true);
    expect((await repo.getStock(pointId))!.available.blanket).toBe(15);
    expect((await repo.getNeed(needId))!.remaining.blanket).toBe(25);
  });

  it('a claimId reused by another volunteer is rejected as duplicate', async () => {
    const { pointId, needId } = await setup(20, 30);
    const claimId = id('C');
    await repo.claim({ claimId, volunteerId: 'v1', pointId, needId, item: 'blanket', qty: 5, now: NOW });
    const r = await repo.claim({ claimId, volunteerId: 'v2', pointId, needId, item: 'blanket', qty: 5, now: NOW });
    expect(r).toEqual({ ok: false, reason: 'duplicate' });
    expect((await repo.getStock(pointId))!.available.blanket).toBe(15);
  });

  it('expire before expiresAt is a no-op; after it, stock and need are restored', async () => {
    const { pointId, needId } = await setup(20, 30);
    const claimId = id('C');
    await repo.claim({ claimId, volunteerId: 'v1', pointId, needId, item: 'blanket', qty: 7, now: NOW });

    expect(await repo.expire(claimId, plus(44))).toBe(false);
    expect((await repo.getClaim(claimId))!.status).toBe('held');
    expect((await repo.getStock(pointId))!.available.blanket).toBe(13);

    expect(await repo.expire(claimId, plus(45))).toBe(true);
    expect((await repo.getClaim(claimId))!.status).toBe('expired');
    expect((await repo.getStock(pointId))!.available.blanket).toBe(20);
    expect((await repo.getNeed(needId))!.remaining.blanket).toBe(30);

    // idempotent: a second expiry (Scheduler retry) changes nothing
    expect(await repo.expire(claimId, plus(60))).toBe(false);
    expect((await repo.getStock(pointId))!.available.blanket).toBe(20);
  });

  it('a picked claim does not expire', async () => {
    const { pointId, needId } = await setup(20, 30);
    const claimId = id('C');
    await repo.claim({ claimId, volunteerId: 'v1', pointId, needId, item: 'blanket', qty: 7, now: NOW });
    await repo.markPicked(claimId, 'v1', plus(10));
    expect(await repo.expire(claimId, plus(90))).toBe(false);
    expect((await repo.getClaim(claimId))!.status).toBe('picked');
  });

  it('reduceNeed on a need with 2 held claims of 10, reduced to 12, returns 1 redirect candidate', async () => {
    const { pointId, needId } = await setup(50, 30);
    const c1 = id('C'), c2 = id('C');
    await repo.claim({ claimId: c1, volunteerId: 'v1', pointId, needId, item: 'blanket', qty: 10, now: NOW });
    await repo.claim({ claimId: c2, volunteerId: 'v2', pointId, needId, item: 'blanket', qty: 10, now: plus(1) });
    const candidates = await repo.reduceNeed(needId, { blanket: 12 });
    expect(candidates).toHaveLength(1);
    expect(candidates[0]!.id).toBe(c2); // the newest claim is redirected first
    expect((await repo.getNeed(needId))!.remaining.blanket).toBe(2); // 12 still needed, 10 kept en route
  });

  it('deliver on another volunteer\'s claim throws Forbidden', async () => {
    const { pointId, needId } = await setup(20, 30);
    const claimId = id('C');
    await repo.claim({ claimId, volunteerId: 'v1', pointId, needId, item: 'blanket', qty: 3, now: NOW });
    await expect(repo.deliver(claimId, 'v2', plus(20))).rejects.toBeInstanceOf(Forbidden);
    expect((await repo.getClaim(claimId))!.status).toBe('held');
  });

  it('deliver records the delivery and an audit event', async () => {
    const { pointId, needId } = await setup(20, 30);
    const claimId = id('C');
    await repo.claim({ claimId, volunteerId: 'v1', pointId, needId, item: 'blanket', qty: 3, now: NOW });
    await repo.markPicked(claimId, 'v1', plus(5));
    const c = await repo.deliver(claimId, 'v1', plus(20));
    expect(c.status).toBe('delivered');
    expect((await repo.getNeed(needId))!.delivered.blanket).toBe(3);
    const ev = await repo.events('2026-12-19'); // 20:20 UTC is 01:50 IST on the 19th
    expect(ev.some((e) => e.type === 'delivered' && e.claimId === claimId)).toBe(true);
    // delivering twice is idempotent
    await repo.deliver(claimId, 'v1', plus(21));
    expect((await repo.getNeed(needId))!.delivered.blanket).toBe(3);
  });

  it('review focus 3: delivering after the need was reduced and closed never pushes remaining below 0, and is recorded', async () => {
    const { pointId, needId } = await setup(20, 10);
    const claimId = id('C');
    await repo.claim({ claimId, volunteerId: 'v1', pointId, needId, item: 'blanket', qty: 10, now: NOW });
    await repo.markPicked(claimId, 'v1', plus(5));
    // someone else covered the shelter: need reduced to 0, then closed, while v1 is en route
    const candidates = await repo.reduceNeed(needId, { blanket: 0 });
    expect(candidates.map((c) => c.id)).toEqual([claimId]);
    await repo.closeNeed(needId);

    const c = await repo.deliver(claimId, 'v1', plus(30));
    expect(c.status).toBe('delivered');
    const need = (await repo.getNeed(needId))!;
    expect(need.remaining.blanket).toBe(0);
    expect(need.status).toBe('closed');
    expect(need.delivered.blanket).toBe(10);
    const ev = await repo.events('2026-12-19');
    expect(ev.some((e) => e.type === 'delivered' && e.claimId === claimId && e.overCommitted === true)).toBe(true);
  });

  it('expiring a redirect candidate does not give its units back to the reduced need', async () => {
    const { pointId, needId } = await setup(50, 30);
    const c1 = id('C'), c2 = id('C');
    await repo.claim({ claimId: c1, volunteerId: 'v1', pointId, needId, item: 'blanket', qty: 10, now: NOW });
    await repo.claim({ claimId: c2, volunteerId: 'v2', pointId, needId, item: 'blanket', qty: 10, now: plus(1) });
    await repo.reduceNeed(needId, { blanket: 12 });
    expect(await repo.expire(c2, plus(50))).toBe(true);
    expect((await repo.getNeed(needId))!.remaining.blanket).toBe(2);
    expect((await repo.getStock(pointId))!.available.blanket).toBe(40);
  });

  it('lists open needs, stock and a volunteer\'s claims; confirmByShelter records receipt', async () => {
    const { pointId, needId } = await setup(20, 30);
    const vol = id('V');
    const claimId = id('C');
    await repo.claim({ claimId, volunteerId: vol, pointId, needId, item: 'blanket', qty: 2, now: NOW });
    expect((await repo.listOpenNeeds()).some((n) => n.id === needId)).toBe(true);
    expect((await repo.listStock()).some((s) => s.pointId === pointId)).toBe(true);
    expect((await repo.listClaimsForVolunteer(vol)).map((c) => c.id)).toEqual([claimId]);
    await repo.confirmByShelter(needId, { blanket: 2 });
    expect((await repo.getNeed(needId))!.received.blanket).toBe(2);
    await repo.closeNeed(needId);
    expect((await repo.listOpenNeeds()).some((n) => n.id === needId)).toBe(false);
  });
});

describe('repo.listActiveClaims (sparse GSI2, no scan)', () => {
  it('lists held and picked claims; delivered, expired and redirected-picked claims drop out', async () => {
    const { pointId, needId } = await setup(50, 50);
    const mk = async (vol: string) => {
      const r = await repo.claim({ claimId: id('C'), volunteerId: vol, pointId, needId, item: 'blanket', qty: 1, now: NOW });
      if (!r.ok) throw new Error('claim failed');
      return r.claim.id;
    };
    const [held, picked, delivered, expired] = await Promise.all([mk('va'), mk('vb'), mk('vc'), mk('vd')]);
    await repo.markPicked(picked, 'vb', plus(1));
    await repo.markPicked(delivered, 'vc', plus(1));
    await repo.deliver(delivered, 'vc', plus(5));
    expect(await repo.expire(expired, plus(46))).toBe(true);

    const active = (await repo.listActiveClaims()).filter((c) => c.needId === needId);
    expect(active.map((c) => [c.id, c.status]).sort()).toEqual([[held, 'held'], [picked, 'picked']].sort());
    for (const c of active) expect(Object.keys(c)).not.toContain('GSI2PK');

    const { createMarkRedirected } = await import('../src/fanout.js');
    const { client } = await import('./helpers.js');
    const { TABLE_NAME } = await import('../src/table.js');
    const p = (await repo.getClaim(picked))!;
    expect(await createMarkRedirected(client, TABLE_NAME)(p, plus(10))).toBe(true);
    expect((await repo.listActiveClaims()).filter((c) => c.needId === needId).map((c) => c.id)).toEqual([held]);
  });
});
