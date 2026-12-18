import { describe, expect, it } from 'vitest';
import { createMock } from '../src/mock';
import type { BoardView, RedirectEvent } from '../src/types';

const vol = (userId: string) => ({ role: 'volunteer' as const, userId });

async function board(m: ReturnType<typeof createMock>) {
  return (await m.handle({ method: 'GET', path: '/board', role: 'coordinator', userId: 'c' })).body as BoardView;
}

describe('demo backend', () => {
  it('a volunteer cannot read the board', async () => {
    const m = createMock();
    expect((await m.handle({ method: 'GET', path: '/board', ...vol('v') })).status).toBe(403);
  });

  it('ranks with core rankRuns and labels tonight a cold wave at 3 °C', async () => {
    const b = await board(createMock());
    expect(b.night.minTempC).toBe(3);
    expect(b.night.level).toBe('cold_wave');
    expect(b.runs.length).toBeGreaterThan(5);
    expect(b.needs.filter((n) => n.status === 'open')).toHaveLength(15);
  });

  it('two claims for the last units: exactly one wins and stock never goes negative', async () => {
    const m = createMock();
    const s = m.peek();
    const need = s.needs.find((n) => n.status === 'open' && (n.remaining.blanket ?? 0) >= 10)!;
    // Leave exactly 5 blankets at P3.
    await m.handle({ method: 'POST', path: '/stock/P3', role: 'point', userId: 'p', body: { counts: { blanket: 5 } } });
    const claim = (id: string) => m.handle({ method: 'POST', path: '/claims', ...vol(id), body: { claimId: id, pointId: 'P3', needId: need.id, item: 'blanket', qty: 5 } });
    const [a, b] = await Promise.all([claim('x1'), claim('x2')]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect(m.peek().stock.find((x) => x.pointId === 'P3')!.available.blanket).toBe(0);
  });

  it('a retried claim with the same id returns the same claim and decrements once', async () => {
    const m = createMock();
    const need = m.peek().needs.find((n) => n.status === 'open' && (n.remaining.blanket ?? 0) >= 10)!;
    const before = m.peek().stock.find((x) => x.pointId === 'P1')!.available.blanket!;
    const body = { claimId: 'same', pointId: 'P1', needId: need.id, item: 'blanket', qty: 3 };
    const r1 = await m.handle({ method: 'POST', path: '/claims', ...vol('v'), body });
    const r2 = await m.handle({ method: 'POST', path: '/claims', ...vol('v'), body });
    expect(r1.body).toEqual(r2.body);
    expect(m.peek().stock.find((x) => x.pointId === 'P1')!.available.blanket).toBe(before - 3);
  });

  it('a shelter lowering its need while a volunteer is en route redirects that volunteer', async () => {
    const m = createMock();
    const need = m.peek().needs.find((n) => n.status === 'open' && n.shelterId.startsWith('S') && (n.remaining.blanket ?? 0) >= 20)!;
    await m.handle({ method: 'POST', path: '/claims', ...vol('rider'), body: { claimId: 'r1', pointId: 'P1', needId: need.id, item: 'blanket', qty: 20 } });
    const reduced = { ...need.requested, blanket: 10 };
    await m.handle({ method: 'POST', path: '/needs', role: 'shelter', userId: 's', body: { shelterId: need.shelterId, requested: reduced, flags: need.flags, peopleTonight: need.peopleTonight, source: 'app' } });
    const ev = (await m.handle({ method: 'GET', path: '/vol/rider/events?since=', ...vol('rider') })).body as { events: RedirectEvent[] };
    expect(ev.events).toHaveLength(1);
    expect(ev.events[0]!.claimId).toBe('r1');
    expect(ev.events[0]!.newRun?.needId).not.toBe(need.id);
    const after = m.peek();
    expect(after.claims.find((c) => c.id === 'r1')!.status).toBe('redirected');
    expect(after.needs.find((n) => n.id === need.id)!.remaining.blanket).toBe(10);
  });

  it('delivering to a street cluster logs coverage with counts only', async () => {
    const m = createMock();
    const need = m.peek().needs.find((n) => n.shelterId.startsWith('K') && n.status === 'open')!;
    await m.handle({ method: 'POST', path: '/claims', ...vol('q'), body: { claimId: 'q1', pointId: 'P1', needId: need.id, item: 'blanket', qty: 5 } });
    await m.handle({ method: 'POST', path: '/claims/q1/delivered', ...vol('q'), body: { asleep: 4, woke: 1, by: 'NSS' } });
    const cov = m.peek().coverage.find((c) => c.spotId === need.shelterId && c.by === 'NSS')!;
    expect(cov).toMatchObject({ items: 5, asleep: 4, woke: 1 });
    expect(Object.keys(cov).sort()).toEqual(['asleep', 'at', 'by', 'id', 'items', 'lat', 'lon', 'spotId', 'woke']);
  });
});
