import { describe, expect, it } from 'vitest';
import {
  ariaSort, buildShareText, districtOptions, expiringClaims, filterBoard, GAP_KEYS, isFiltered, lowStock, nextActions, nextSort, NO_FILTER, silentNeeds, sortGaps,
} from '../src/lib/board-next';
import { b2, DICT2 } from '../src/lib/board2';
import type { GapRow } from '../src/lib/board';
import type { BoardNeed, Claim, Stock } from '../src/types';

const NOW = Date.parse('2026-12-19T21:00:00+05:30');
const tonight = '2026-12-19T20:30:00+05:30';
const lastNight = '2026-12-18T22:00:00+05:30';

const need = (id: string, shelterId: string, remaining: Record<string, number>, over: Partial<BoardNeed> = {}): BoardNeed => ({
  id, shelterId, remaining, requested: remaining, flags: { womenChildren: false, elderly: false, wetNight: false },
  peopleTonight: 10, status: 'open', version: 1, createdAt: tonight, source: 'app', ...over,
});
const claim = (id: string, needId: string, item: string, minsLeft: number, status: Claim['status'] = 'held'): Claim => ({
  id, volunteerId: 'v-1234', pointId: 'P1', needId, item: item as Claim['item'], qty: 5, status, expiresAt: new Date(NOW + minsLeft * 60_000).toISOString(), createdAt: tonight,
});
const stock = (pointId: string, available: Record<string, number>): Stock => ({ pointId, available, version: 1 });
const district: Record<string, string> = { S1: 'North', S2: 'North', S3: 'South', P1: 'North', P2: 'South' };
const d = { districtOfSpot: (id: string) => district[id] ?? '', districtOfPoint: (id: string) => district[id] ?? '' };

describe('expiring claims', () => {
  it('lists held claims with 10 minutes or less left, soonest first', () => {
    const cs = [claim('a', 'n1', 'blanket', 8), claim('b', 'n1', 'blanket', 3), claim('c', 'n1', 'blanket', 30), claim('d', 'n1', 'blanket', 5, 'picked'), claim('e', 'n1', 'blanket', -2)];
    expect(expiringClaims(cs, NOW).map((c) => c.id)).toEqual(['b', 'a']);
  });
});

describe('silent shelters', () => {
  it('flags an open need not touched tonight, using the update time before the creation time', () => {
    const ns = [
      need('n1', 'S1', { blanket: 5 }, { createdAt: lastNight }),
      need('n2', 'S2', { blanket: 5 }, { createdAt: lastNight, updatedAt: tonight }),
      need('n3', 'S3', { blanket: 5 }, { createdAt: tonight }),
      need('n4', 'S3', { blanket: 0 }, { createdAt: lastNight }),
      need('n5', 'S3', { blanket: 5 }, { createdAt: lastNight, status: 'closed' }),
    ];
    expect(silentNeeds(ns, NOW).map((n) => n.id)).toEqual(['n1']);
  });
  it('treats a time we cannot read as no news, never as fresh', () => {
    expect(silentNeeds([need('n1', 'S1', { blanket: 2 }, { createdAt: 'garbage' })], NOW)).toHaveLength(1);
  });
});

describe('low stock', () => {
  const ns = [need('n1', 'S1', { blanket: 30, socks: 5 }), need('n2', 'S2', { blanket: 10 })];
  it('flags an item someone wants when the point holds fewer than wanted and at most 10', () => {
    const out = lowStock(ns, [stock('P1', { blanket: 4, socks: 50, cap: 0 }), stock('P2', { blanket: 25 })]);
    expect(out).toEqual([{ pointId: 'P1', item: 'blanket', have: 4, want: 40 }]);
  });
  it('an item nobody asks for is never "low", even at zero', () => {
    expect(lowStock(ns, [stock('P1', { cap: 0 })])).toEqual([]);
  });
  it('worst shortfall first', () => {
    const out = lowStock(ns, [stock('P1', { blanket: 9 }), stock('P2', { blanket: 1 })]);
    expect(out.map((o) => o.pointId)).toEqual(['P2', 'P1']);
  });
});

describe('nextActions', () => {
  const score = (n: BoardNeed) => (n.id === 'hot' ? 90 : 40);
  it('orders expiring claim, top need, low stock, silent shelter', () => {
    const ns = [need('cool', 'S1', { blanket: 3 }, { createdAt: lastNight }), need('hot', 'S2', { blanket: 20 })];
    const out = nextActions({ needs: ns, claims: [claim('c1', 'hot', 'blanket', 4)], stock: [stock('P1', { blanket: 2 })], now: NOW, score });
    expect(out.map((a) => a.kind)).toEqual(['expiring', 'need', 'lowstock', 'silent']);
    expect(out[0]).toMatchObject({ count: 1, minutes: 4, target: 'claim-c1' });
    expect(out[1]).toMatchObject({ needId: 'hot', score: 90, units: 20, target: 'need-hot' });
    expect(out[2]).toMatchObject({ pointId: 'P1', item: 'blanket', have: 2, want: 23, more: 0 });
    expect(out[3]).toMatchObject({ needId: 'cool', count: 1 });
  });
  it('the highest score wins, then more units, then id (no randomness)', () => {
    const ns = [need('b', 'S1', { blanket: 5 }), need('a', 'S2', { blanket: 5 }), need('c', 'S3', { blanket: 9 })];
    const out = nextActions({ needs: ns, claims: [], stock: [], now: NOW, score: () => 50 });
    expect(out.find((x) => x.kind === 'need')).toMatchObject({ needId: 'c' });
    const eq = nextActions({ needs: [ns[0]!, ns[1]!], claims: [], stock: [], now: NOW, score: () => 50 });
    expect(eq.find((x) => x.kind === 'need')).toMatchObject({ needId: 'a' });
  });
  it('is empty when nothing is open, expiring, low or quiet', () => {
    expect(nextActions({ needs: [need('x', 'S1', { blanket: 0 })], claims: [], stock: [stock('P1', { blanket: 50 })], now: NOW, score })).toEqual([]);
  });
  it('is the same on every call for the same data', () => {
    const args = { needs: [need('hot', 'S2', { blanket: 20 })], claims: [], stock: [], now: NOW, score };
    expect(nextActions(args)).toEqual(nextActions(args));
  });
});

describe('filterBoard', () => {
  const data = {
    needs: [need('n1', 'S1', { blanket: 5, socks: 2 }), need('n2', 'S3', { blanket: 7 }), need('n3', 'S1', { cap: 4 }), need('n4', 'S1', { blanket: 0 }, { status: 'closed' })],
    stock: [stock('P1', { blanket: 10, socks: 3 }), stock('P2', { blanket: 1 })],
    activeClaims: [claim('c1', 'n1', 'blanket', 20), claim('c2', 'n1', 'socks', 20), claim('c3', 'n2', 'blanket', 20)],
  };
  it('no filter returns the same object', () => {
    expect(filterBoard(data, NO_FILTER, d)).toBe(data);
    expect(isFiltered(NO_FILTER)).toBe(false);
  });
  it('by district keeps that district everywhere', () => {
    const v = filterBoard(data, { district: 'North', item: '' }, d);
    expect(v.needs.map((n) => n.id)).toEqual(['n1', 'n3', 'n4']);
    expect(v.stock.map((s) => s.pointId)).toEqual(['P1']);
    expect(v.activeClaims.map((c) => c.id)).toEqual(['c1', 'c2']);
  });
  it('by item drops open needs that do not ask for it and zeroes the other items', () => {
    const v = filterBoard(data, { district: '', item: 'blanket' }, d);
    expect(v.needs.map((n) => n.id)).toEqual(['n1', 'n2', 'n4']);
    expect(v.needs[0]!.remaining).toEqual({ blanket: 5 });
    expect(v.stock[0]!.available).toEqual({ blanket: 10 });
    expect(v.activeClaims.map((c) => c.id)).toEqual(['c1', 'c3']);
  });
  it('both together', () => {
    const v = filterBoard(data, { district: 'South', item: 'blanket' }, d);
    expect(v.needs.map((n) => n.id)).toEqual(['n2']);
    expect(v.stock.map((s) => s.pointId)).toEqual(['P2']);
  });
  it('lists the districts that exist, sorted, without blanks', () => {
    expect(districtOptions({ needs: [...data.needs, need('n9', 'ZZ', { blanket: 1 })], stock: data.stock, ...d })).toEqual(['North', 'South']);
  });
});

describe('sortable gap table', () => {
  const rows: GapRow[] = [
    { district: 'East', unmet: 10, stock: 4, gap: 6, shelters: 2, claims: 0 },
    { district: 'West', unmet: 30, stock: 30, gap: 0, shelters: 5, claims: 3 },
    { district: 'North', unmet: 10, stock: 0, gap: 10, shelters: 1, claims: 1 },
  ];
  it('sorts numbers both ways with district as the tie-break', () => {
    expect(sortGaps(rows, 'unmet', 'desc').map((r) => r.district)).toEqual(['West', 'East', 'North']);
    expect(sortGaps(rows, 'unmet', 'asc').map((r) => r.district)).toEqual(['East', 'North', 'West']);
    expect(sortGaps(rows, 'gap', 'desc').map((r) => r.district)).toEqual(['North', 'East', 'West']);
  });
  it('sorts the district column A to Z and back', () => {
    expect(sortGaps(rows, 'district', 'asc').map((r) => r.district)).toEqual(['East', 'North', 'West']);
    expect(sortGaps(rows, 'district', 'desc').map((r) => r.district)).toEqual(['West', 'North', 'East']);
  });
  it('does not change the input', () => {
    const copy = JSON.stringify(rows);
    sortGaps(rows, 'stock', 'asc');
    expect(JSON.stringify(rows)).toBe(copy);
  });
  it('a click flips the same column and starts a new number column large-first', () => {
    expect(nextSort({ key: 'gap', dir: 'desc' }, 'gap')).toEqual({ key: 'gap', dir: 'asc' });
    expect(nextSort({ key: 'gap', dir: 'desc' }, 'stock')).toEqual({ key: 'stock', dir: 'desc' });
    expect(nextSort({ key: 'gap', dir: 'desc' }, 'district')).toEqual({ key: 'district', dir: 'asc' });
  });
  it('aria-sort is set on exactly one column', () => {
    const cur = { key: 'unmet' as const, dir: 'asc' as const };
    expect(GAP_KEYS.map((k) => ariaSort(cur, k))).toEqual(['none', 'ascending', 'none', 'none', 'none', 'none']);
    expect(ariaSort({ key: 'gap', dir: 'desc' }, 'gap')).toBe('descending');
  });
});

describe('WhatsApp status text', () => {
  const ns = [need('n1', 'S1', { blanket: 20, socks: 5 }, { peopleTonight: 77 }), need('n2', 'S3', { blanket: 10 })];
  const gaps: GapRow[] = [
    { district: 'North', unmet: 25, stock: 5, gap: 20, shelters: 1, claims: 0 },
    { district: 'unknown', unmet: 9, stock: 0, gap: 9, shelters: 1, claims: 0 },
    { district: 'South', unmet: 10, stock: 0, gap: 10, shelters: 1, claims: 0 },
    { district: 'East', unmet: 3, stock: 0, gap: 3, shelters: 1, claims: 0 },
    { district: 'West', unmet: 1, stock: 0, gap: 1, shelters: 1, claims: 0 },
    { district: 'Clear', unmet: 1, stock: 9, gap: 0, shelters: 1, claims: 0 },
  ];
  const base = { needs: ns, stock: [stock('P1', { blanket: 12, cap: 3 })], claims: [claim('c1', 'n1', 'blanket', 5), claim('c2', 'n2', 'blanket', 30, 'picked')], gaps, now: NOW, demo: false, time: '9:00 PM', date: '19 Dec' };
  it('English: counts only, in a fixed order', () => {
    const t = buildShareText({ ...base, lang: 'en' });
    expect(t.split('\n')).toEqual([
      'Blanket Run: tonight\'s status (9:00 PM, 19 Dec)',
      'Open requests: 2',
      'Still needed: 35 items',
      'Runs on the way: 2',
      'Stock at collection points: 15 items',
      'Claims running out in 10 minutes: 1',
      'Districts with the biggest gap:',
      '- North: 20 items short',
      '- South: 10 items short',
      '- East: 3 items short',
      'Counts only. No names or addresses.',
    ]);
  });
  it('Hindi has the same lines and no unfilled placeholder', () => {
    const t = buildShareText({ ...base, lang: 'hi' });
    expect(t).toContain('खुली माँगें: 2');
    expect(t).toContain('अभी भी चाहिए: 35 चीज़ें');
    expect(t).not.toMatch(/\{\w+\}/);
    expect(t.split('\n')).toHaveLength(11);
  });
  it('never carries a shelter, point or volunteer identifier, or a digit run that looks like a phone number', () => {
    for (const lang of ['hi', 'en'] as const) {
      const t = buildShareText({ ...base, lang });
      expect(t).not.toMatch(/S[0-9]|P[0-9]|v-1234|n1|n2/);
      expect(t).not.toMatch(/\d{6,}/);
      expect(t).not.toMatch(/77/); // peopleTonight is never used
    }
  });
  it('labels a simulated night', () => {
    expect(buildShareText({ ...base, lang: 'en', demo: true })).toContain('simulated');
    expect(buildShareText({ ...base, lang: 'hi', demo: true })).toContain('सिमुलेटेड');
  });
  it('leaves out the expiring and gap lines when there are none', () => {
    const t = buildShareText({ ...base, lang: 'en', claims: [], gaps: [] });
    expect(t).not.toContain('running out');
    expect(t).not.toContain('biggest gap');
  });
});

describe('board2 strings', () => {
  it('Hindi and English have the same keys', () => {
    expect(Object.keys(DICT2.hi).sort()).toEqual(Object.keys(DICT2.en).sort());
  });
  it('every string is filled and has the same placeholders in both languages', () => {
    for (const k of Object.keys(DICT2.en)) {
      expect(DICT2.hi[k]!.trim().length, k).toBeGreaterThan(0);
      expect(DICT2.en[k]!.trim().length, k).toBeGreaterThan(0);
      const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
      expect(ph(DICT2.hi[k]!), k).toBe(ph(DICT2.en[k]!));
    }
  });
  it('Hindi strings hold Devanagari and English strings do not', () => {
    for (const [k, v] of Object.entries(DICT2.hi)) if (!/^b2\.(sort_none)$/.test(k)) expect(/[\u0900-\u097F]/.test(v), k).toBe(true);
    for (const [k, v] of Object.entries(DICT2.en)) expect(/[\u0900-\u097F]/.test(v), k).toBe(false);
  });
  it('the "one" forms exist in both languages and use the singular', () => {
    expect(b2('en', 'b2.filter_result', { n: 1 })).toBe('Showing 1 open request.');
    expect(b2('hi', 'b2.filter_result', { n: 1 })).toBe('1 खुली माँग दिख रही है।');
    expect(b2('en', 'b2.filter_result', { n: 4 })).toBe('Showing 4 open requests.');
  });
});
