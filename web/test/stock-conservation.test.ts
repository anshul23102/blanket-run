// The hard part of the problem statement: keep stock accurate when two volunteers claim the same bundle or a
// shelter's needs change mid-route. This test throws thousands of random operations at the demo backend (claims,
// double claims, bad quantities, deliveries, hand-offs of expired claims, shelters lowering and raising their ask,
// the clock running past holds) and checks the books after EVERY step:
//   1. nothing is ever negative, not stock, not what a shelter still needs;
//   2. stock is conserved: at each collection point, per item, what is on the shelf + what is out on the road or
//      delivered = what was there at the start. No blanket is created or lost;
//   3. a shelter is never promised more than it asked for: still needed + on the road <= asked.
// The real API enforces the same rules with DynamoDB conditional writes (see api/test); this proves the rules themselves.
import { describe, expect, it } from 'vitest';
import { createMock } from '../src/mock';
import { ITEM_ORDER, type ItemType } from '../src/types';

function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const OUT = new Set(['held', 'picked', 'redirected', 'delivered']);

function books(m: ReturnType<typeof createMock>) {
  const s = m.peek();
  const per = new Map<string, number>(); // `${point}|${item}` -> shelf + out
  for (const st of s.stock) for (const it of ITEM_ORDER) per.set(`${st.pointId}|${it}`, (st.available[it] ?? 0));
  for (const c of s.claims) if (OUT.has(c.status)) per.set(`${c.pointId}|${c.item}`, (per.get(`${c.pointId}|${c.item}`) ?? 0) + c.qty);
  return { s, per };
}

function check(m: ReturnType<typeof createMock>, initial: Map<string, number>, step: string) {
  const { s, per } = books(m);
  for (const st of s.stock) for (const it of ITEM_ORDER) {
    const v = st.available[it] ?? 0;
    expect(v, `${step}: negative stock ${st.pointId} ${it}`).toBeGreaterThanOrEqual(0);
    expect(Number.isInteger(v), `${step}: fractional stock ${st.pointId} ${it}`).toBe(true);
  }
  for (const [k, v] of initial) expect(per.get(k) ?? 0, `${step}: stock not conserved at ${k}`).toBe(v);
  for (const n of s.needs) for (const it of ITEM_ORDER) {
    const rem = n.remaining[it] ?? 0;
    expect(rem, `${step}: negative need ${n.id} ${it}`).toBeGreaterThanOrEqual(0);
    if (n.status === 'open') {
      const road = s.claims.filter((c) => c.needId === n.id && c.item === it && (c.status === 'held' || c.status === 'picked')).reduce((x, c) => x + c.qty, 0);
      expect(rem + road, `${step}: ${n.id} ${it} is promised more than asked`).toBeLessThanOrEqual(n.requested[it] ?? 0);
    }
  }
}

describe('stock conservation under random claims, hand-offs and mid-route changes', () => {
  for (const seed of [1, 7, 42, 2026]) {
    it(`seed ${seed}: 600 random operations keep the books balanced`, async () => {
      let clock = Date.parse('2026-12-20T20:00:00+05:30');
      const m = createMock({ now: () => new Date(clock) });
      await m.handle({ method: 'GET', path: '/board', role: 'coordinator', userId: 'c' });
      const initial = books(m).per;
      const rnd = prng(seed);
      const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)]!;
      const vols = ['v1', 'v2', 'v3', 'v4'];
      let n = 0;
      for (let i = 0; i < 600; i++) {
        const s = m.peek();
        const r = rnd();
        const vol = pick(vols);
        if (r < 0.4) {
          const need = pick(s.needs.filter((x) => x.status === 'open'));
          const item = pick(ITEM_ORDER.filter((it) => (need?.remaining[it] ?? 0) > 0).concat(['blanket' as ItemType]));
          const st = pick(s.stock);
          // sometimes a deliberately bad quantity: zero, negative, fractional
          const qty = rnd() < 0.15 ? pick([0, -5, 2.5, Number.NaN]) : 1 + Math.floor(rnd() * 25);
          if (need) await m.handle({ method: 'POST', path: '/claims', body: { claimId: `c${++n}`, pointId: st.pointId, needId: need.id, item, qty }, role: 'volunteer', userId: vol });
        } else if (r < 0.55) {
          // the very same claim id twice, as a flaky phone would send it
          const c = pick(s.claims);
          if (c) await m.handle({ method: 'POST', path: '/claims', body: { claimId: c.id, pointId: c.pointId, needId: c.needId, item: c.item, qty: c.qty }, role: 'volunteer', userId: c.volunteerId });
        } else if (r < 0.7) {
          const c = pick(s.claims.filter((x) => x.status === 'held'));
          if (c) await m.handle({ method: 'POST', path: `/claims/${c.id}/picked`, body: {}, role: 'volunteer', userId: c.volunteerId });
        } else if (r < 0.83) {
          // delivery, including of claims that are already expired or delivered: must never create stock
          const c = pick(s.claims);
          if (c) await m.handle({ method: 'POST', path: `/claims/${c.id}/delivered`, body: {}, role: 'volunteer', userId: c.volunteerId });
        } else if (r < 0.95) {
          // the shelter changes its ask mid-route, up or down, sometimes to zero
          const need = pick(s.needs.filter((x) => x.status === 'open'));
          if (need) {
            const requested: Record<string, number> = {};
            for (const it of ITEM_ORDER) if ((need.requested[it] ?? 0) > 0 || rnd() < 0.1) requested[it] = rnd() < 0.2 ? 0 : Math.floor(rnd() * 60);
            await m.handle({ method: 'POST', path: '/needs', body: { id: need.id, shelterId: need.shelterId, requested, flags: need.flags, peopleTonight: need.peopleTonight, source: need.source }, role: 'shelter', userId: 'sh' });
          }
        } else {
          clock += Math.floor(rnd() * 90) * 60_000; // time passes: holds run out
          await m.handle({ method: 'GET', path: '/board', role: 'coordinator', userId: 'c' });
        }
        check(m, initial, `seed ${seed} step ${i}`);
      }
    });
  }

  it('two volunteers claiming the same last bundle: exactly one wins, the other is told why', async () => {
    const m = createMock();
    const s0 = m.peek();
    const need = s0.needs.find((x) => x.status === 'open' && (x.remaining.blanket ?? 0) > 0)!;
    const st = s0.stock.find((x) => (x.available.blanket ?? 0) >= (need.remaining.blanket ?? 0))!;
    const qty = need.remaining.blanket!; // the whole of what is still needed
    const before = st.available.blanket!;
    const a = await m.handle({ method: 'POST', path: '/claims', body: { claimId: 'a', pointId: st.pointId, needId: need.id, item: 'blanket', qty }, role: 'volunteer', userId: 'va' });
    const b = await m.handle({ method: 'POST', path: '/claims', body: { claimId: 'b', pointId: st.pointId, needId: need.id, item: 'blanket', qty }, role: 'volunteer', userId: 'vb' });
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect(m.peek().stock.find((x) => x.pointId === st.pointId)!.available.blanket).toBe(before - qty);
    expect(m.peek().needs.find((x) => x.id === need.id)!.remaining.blanket ?? 0).toBe(0);
  });

  it('a claim that already expired cannot be delivered and does not add stock', async () => {
    let clock = Date.parse('2026-12-20T20:00:00+05:30');
    const m = createMock({ now: () => new Date(clock) });
    const s = m.peek();
    const need = s.needs.find((x) => x.status === 'open' && (x.remaining.blanket ?? 0) >= 5)!;
    const st = s.stock.find((x) => (x.available.blanket ?? 0) >= 5)!;
    const before = st.available.blanket!;
    await m.handle({ method: 'POST', path: '/claims', body: { claimId: 'e1', pointId: st.pointId, needId: need.id, item: 'blanket', qty: 5 }, role: 'volunteer', userId: 've' });
    clock += 6 * 60 * 60_000;
    await m.handle({ method: 'GET', path: '/board', role: 'coordinator', userId: 'c' });
    const late = await m.handle({ method: 'POST', path: '/claims/e1/delivered', body: {}, role: 'volunteer', userId: 've' });
    expect(late.status).toBe(409);
    expect(m.peek().stock.find((x) => x.pointId === st.pointId)!.available.blanket).toBe(before);
  });
});
