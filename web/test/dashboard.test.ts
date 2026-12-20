import { describe, expect, it } from 'vitest';
import { claimFunnel, computeAttention, priorityBuckets, stockCover } from '../src/lib/attention';
import { DISTRICTS, districtHeat, dt, dusibStrip, levelOf } from '../src/components/dashboard/model';
import en from '../src/i18n/dashboard.en.json';
import hi from '../src/i18n/dashboard.hi.json';
import occ from '../src/data/dusib-occupancy.json';
import type { BoardNeed, Claim, Stock } from '../src/types';

const NOW = Date.parse('2026-12-19T21:00:00+05:30');
const tonight = '2026-12-19T20:30:00+05:30';
const lastNight = '2026-12-18T22:00:00+05:30';
const need = (id: string, shelterId: string, remaining: Record<string, number>, over: Partial<BoardNeed> = {}): BoardNeed => ({
  id, shelterId, remaining, requested: { ...remaining }, flags: { womenChildren: false, elderly: false, wetNight: false },
  peopleTonight: 10, status: 'open', version: 1, createdAt: tonight, source: 'app', ...over,
});
const claim = (id: string, needId: string, mins: number, qty = 5, status: Claim['status'] = 'held'): Claim => ({
  id, volunteerId: 'v-1', pointId: 'P1', needId, item: 'blanket', qty, status, expiresAt: new Date(NOW + mins * 60_000).toISOString(), createdAt: tonight,
});
const stock = (pointId: string, available: Record<string, number>): Stock => ({ pointId, available, version: 1 });
const base = { claims: [] as Claim[], stock: [] as Stock[], now: NOW, score: () => 50 };

describe('computeAttention', () => {
  it('is empty when nothing is wrong', () => {
    const r = computeAttention({ ...base, needs: [] });
    expect(r.items).toEqual([]);
    expect(r.total).toBe(0);
  });

  it('puts expiring claims first, then the top need by score, and links each row to one page', () => {
    const needs = [need('n1', 'S1', { blanket: 10 }), need('n2', 'S2', { blanket: 40 })];
    const r = computeAttention({ ...base, needs, claims: [claim('c1', 'n1', 4)], score: (n) => (n.id === 'n2' ? 82 : 40) });
    expect(r.items.map((i) => i.kind)).toEqual(['expiring', 'need', 'silent'].filter((k) => r.items.some((i) => i.kind === k)));
    expect(r.items[0]).toMatchObject({ kind: 'expiring', tone: 'stop', href: '#/runs', p: { n: 1, min: 4 } });
    expect(r.items[1]).toMatchObject({ kind: 'need', tone: 'stop', href: '#/needs/n2', p: { score: 82, units: 40, spotId: 'S2' } });
  });

  it('a need below 70 is "tonight" (warn), not "now"', () => {
    const r = computeAttention({ ...base, needs: [need('n1', 'S1', { blanket: 3 })], score: () => 60 });
    expect(r.items.find((i) => i.kind === 'need')?.tone).toBe('warn');
  });

  it('flags sensitive groups by need flag or by a sensitive spot, and only counts them', () => {
    const needs = [need('n1', 'K02', { blanket: 5 }), need('n2', 'S1', { blanket: 5 }, { flags: { womenChildren: true, elderly: false, wetNight: false } }), need('n3', 'S2', { blanket: 5 })];
    const r = computeAttention({ ...base, needs, sensitiveSpot: (id) => id === 'K02', score: (n) => ({ n1: 70, n2: 60, n3: 30 })[n.id] ?? 0 });
    const s = r.items.find((i) => i.kind === 'sensitive')!;
    expect(s.p.n).toBe(2);
    expect(s.tone).toBe('stop');
    expect(JSON.stringify(r.items)).not.toMatch(/lat|lon|phone/i);
  });

  it('low stock links to that collection point; review and silent link to the need', () => {
    const needs = [need('n1', 'S1', { blanket: 30 }, { createdAt: lastNight, needsReview: true })];
    const r = computeAttention({ ...base, needs, stock: [stock('P7', { blanket: 4 })], score: () => 30 });
    expect(r.items.find((i) => i.kind === 'lowstock')).toMatchObject({ href: '#/stock/P7', p: { have: 4, want: 30, pointId: 'P7' } });
    expect(r.items.find((i) => i.kind === 'review')?.href).toBe('#/needs/n1');
    expect(r.items.find((i) => i.kind === 'silent')?.p.n).toBe(1);
  });

  it('shelters not reporting: warn under half, info otherwise, nothing when all report or total is unknown', () => {
    const q = (reporting: number, total: number) => computeAttention({ ...base, needs: [], dataQuality: { officialAsOf: null, shelterReporting: { reporting, total } } }).items[0];
    expect(q(100, 383)).toMatchObject({ kind: 'reporting', tone: 'warn', href: '#/districts', p: { n: 283, total: 383 } });
    expect(q(300, 383)?.tone).toBe('info');
    expect(q(383, 383)).toBeUndefined();
    expect(computeAttention({ ...base, needs: [], dataQuality: { officialAsOf: null, shelterReporting: null } }).items).toEqual([]);
  });

  it('sightings become one map row with a count', () => {
    const r = computeAttention({ ...base, needs: [], sightings: [{ clusterId: 'K04', kind: 'eviction', at: tonight }, { clusterId: 'K05', kind: 'moved', at: tonight }] });
    expect(r.items[0]).toMatchObject({ kind: 'sighting', href: '#/map', p: { n: 2 } });
  });

  it('cuts to the limit (default 5) and reports the full total', () => {
    const needs = [need('n1', 'S1', { blanket: 30 }, { createdAt: lastNight, needsReview: true, flags: { womenChildren: true, elderly: false, wetNight: false } })];
    const r = computeAttention({
      ...base, needs, stock: [stock('P7', { blanket: 2 })], claims: [claim('c1', 'n1', 3)], score: () => 90,
      sightings: [{ clusterId: 'K1', kind: 'cleared', at: tonight }], dataQuality: { officialAsOf: null, shelterReporting: { reporting: 10, total: 100 } },
    });
    expect(r.total).toBe(8);
    expect(r.items).toHaveLength(5);
    expect(computeAttention({ ...base, needs, score: () => 90, limit: 2 }).items).toHaveLength(2);
    // sorted: ranks never increase down the list
    const ranks = r.items.map((i) => i.rank);
    expect([...ranks].sort((a, b) => b - a)).toEqual(ranks);
  });

  it('ignores closed needs and zero remaining', () => {
    const needs = [need('n1', 'S1', { blanket: 0 }), need('n2', 'S1', { blanket: 9 }, { status: 'closed' })];
    expect(computeAttention({ ...base, needs, score: () => 99 }).items).toEqual([]);
  });
});

describe('priorityBuckets, claimFunnel, stockCover', () => {
  it('buckets open needs at 70 and 55', () => {
    const needs = [need('a', 'S1', { blanket: 1 }), need('b', 'S1', { blanket: 1 }), need('c', 'S1', { blanket: 1 }), need('d', 'S1', { blanket: 0 })];
    const s = { a: 70, b: 55, c: 54, d: 99 } as Record<string, number>;
    expect(priorityBuckets(needs, (n) => s[n.id]!)).toEqual({ high: 1, mid: 1, low: 1, total: 3 });
  });

  it('funnel: delivered is what is neither short nor on the road', () => {
    const n = need('n', 'S1', { blanket: 20 }, { requested: { blanket: 100 } });
    const f = claimFunnel([n], [claim('h', 'n', 20, 10, 'held'), claim('p', 'n', 20, 15, 'picked')]);
    expect(f).toEqual({ requested: 100, taken: 80, picked: 15 + 55, delivered: 55 });
    expect(claimFunnel([], [])).toEqual({ requested: 0, taken: 0, picked: 0, delivered: 0 });
  });

  it('cover: stock over tonight\'s ask in nights, null when nobody asked, least cover first', () => {
    const needs = [
      need('n', 'S1', { blanket: 30, jacket_adult: 10 }, { requested: { blanket: 40, jacket_adult: 10 } }),
      // a closed need is history: it must not count as tonight's ask (the Dashboard used to count it and disagree with the Stock page)
      need('x', 'S2', { blanket: 0 }, { status: 'closed', requested: { blanket: 99 } }),
    ];
    const rows = stockCover([stock('P1', { blanket: 20, jacket_adult: 30, cap: 5 })], needs);
    // 20 / 30 = 0.666: shown as 0.6 (rounded down, never promising more cover than there is), as on the Stock page
    expect(rows.find((r) => r.item === 'blanket')).toMatchObject({ have: 20, asked: 30, nights: 0.6 });
    expect(rows.find((r) => r.item === 'jacket_adult')?.nights).toBe(3);
    expect(rows.find((r) => r.item === 'cap')?.nights).toBeNull();
    expect(rows[0]!.item).toBe('blanket');
    expect(rows[rows.length - 1]!.nights).toBeNull();
  });
});

describe('district heat', () => {
  it('always has all 11 districts plus Unknown, sorted by need', () => {
    const needs = [need('a', 'S1', { blanket: 10 }), need('b', 'S2', { blanket: 50 }), need('c', 'S3', { blanket: 5 }), need('d', 'S4', { blanket: 5 }, { status: 'closed' })];
    const dist: Record<string, string> = { S1: 'East', S2: 'Central', S3: 'Not a district', S4: 'West' };
    const rows = districtHeat(needs, (id) => dist[id] ?? '');
    expect(rows).toHaveLength(12);
    expect(new Set(rows.map((r) => r.district))).toEqual(new Set(DISTRICTS));
    expect(rows[0]).toMatchObject({ district: 'Central', unmet: 50, level: 3 });
    expect(rows[1]).toMatchObject({ district: 'East', unmet: 10, level: 1 });
    expect(rows.find((r) => r.district === 'Unknown')?.unmet).toBe(5);
    expect(rows.find((r) => r.district === 'West')?.unmet).toBe(0);
    expect(rows.reduce((s, r) => s + r.listed, 0)).toBe(383);
  });
  it('levels use fixed cut-offs', () => {
    expect([0, 1, 14, 15, 39, 40].map(levelOf)).toEqual([0, 1, 1, 2, 2, 3]);
  });
});

describe('saved DUSIB report', () => {
  it('cites its source file and date, holds counts only', () => {
    expect(occ.source).toBe('docs/research/data/dusib_occupancy_2026-12-18.csv');
    expect(occ.savedOn).toBe('2026-12-18');
    expect(occ.note).toMatch(/partial/);
    expect(Object.keys(occ.nights[0]!).sort()).toEqual(['bedsOfReporting', 'night', 'partial', 'people', 'reporting']);
  });
  it('matches the numbers in DESIGN-V3 and the last full night is the 16th', () => {
    const d = dusibStrip();
    expect(d.nights.map((n) => n.people)).toEqual([6606, 6801, 6650, 6510, 6282, 4810]);
    expect(d.nights.map((n) => n.reporting)).toEqual([292, 282, 268, 257, 245, 195]);
    expect(d.latest?.night).toBe('2026-12-16');
    expect(d.newest?.partial).toBe(true);
    expect(d.listed).toBe(383);
    expect(d.bedsListed).toBe(20900);
    expect(d.kinds.tent.locations + d.kinds.permanent.locations + d.kinds.portaCabin.locations + d.kinds.other.locations).toBe(383);
  });
});

describe('dashboard dictionaries', () => {
  const DEV = /[\u0900-\u097F]/;
  const ALLOWED = new Set(['DUSIB', 'WhatsApp', 'delhishelterboard.in']);
  it('same keys in en and hi', () => {
    expect(Object.keys(hi).filter((k) => !(k in en))).toEqual([]);
    expect(Object.keys(en).filter((k) => !(k in hi))).toEqual([]);
  });
  it('en has no Devanagari; hi has no English words beyond brand names', () => {
    expect(Object.entries(en).filter(([, v]) => DEV.test(v)).map(([k]) => k)).toEqual([]);
    const leak = Object.entries(hi).flatMap(([k, v]) => {
      const words = v.replace(/\{\w+\}/g, '').match(/[A-Za-z][A-Za-z0-9.\-]{1,}/g) ?? [];
      const bad = words.filter((w) => !ALLOWED.has(w));
      return bad.length ? [`${k}: ${bad.join(' ')}`] : [];
    });
    expect(leak).toEqual([]);
    expect(Object.entries(hi).filter(([k, v]) => !DEV.test(v) && !/^\{/.test(v) && !k.includes('dist.')).map(([k]) => k)).toEqual([]);
  });
  it('Latin digits only, every placeholder in en is in hi', () => {
    expect(Object.values(hi).filter((v) => /[\u0966-\u096F]/.test(v))).toEqual([]);
    for (const [k, v] of Object.entries(en)) {
      const want = (v.match(/\{\w+\}/g) ?? []).sort();
      const got = ((hi as Record<string, string>)[k]!.match(/\{\w+\}/g) ?? []).sort();
      expect(got, k).toEqual(want);
    }
  });
  it('has Hindi names for all 12 district labels, and dt picks the plural form', () => {
    for (const d of DISTRICTS) expect(dt('hi', `dash.dist.${d}`)).not.toBe(`dash.dist.${d}`);
    expect(dt('en', 'dash.att_expiring', { n: 1 })).toBe('1 claim about to expire');
    expect(dt('en', 'dash.att_expiring', { n: 3 })).toBe('3 claims about to expire');
    expect(dt('hi', 'dash.nonexistent')).toBe('dash.nonexistent');
  });
  it('no bare "0" stands in for an unknown: unknown has its own word', () => {
    expect(en['dash.unknown']).toBe('unknown');
    expect(hi['dash.unknown']).toBe('पता नहीं');
  });
});
