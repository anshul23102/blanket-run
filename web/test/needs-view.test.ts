import { describe, expect, it } from 'vitest';
import { priority, type ColdNight, type Shelter } from '@br/core';
import {
  districtLabels, matchesTab, metCount, nearestStock, openByDistrict, priorityBreakdown, rankNeeds, reasonFlags, scoreTone, tabCounts, NEED_TABS,
} from '../src/lib/needs-view';
import { coverageFor } from '../src/lib/board';
import { NO_FILTER } from '../src/lib/board-next';
import { SHELTERS } from '../src/data';
import type { BoardNeed, Stock } from '../src/types';
import enText from '../src/i18n/needs.en.json';
import hiText from '../src/i18n/needs.hi.json';
import enMap from '../src/i18n/map.en.json';
import hiMap from '../src/i18n/map.hi.json';

const night = (level: ColdNight['level'], wet = false): ColdNight => ({ date: '2026-12-19', minTempC: 5, departureC: -4, wet, level });
const shelter = (id: string, purpose: Shelter['purpose'] = 'general', lat: number | null = 28.6, lon: number | null = 77.2): Shelter => ({
  id, name: id, district: 'North', purpose, capacity: 100, lat, lon, locationKnown: lat !== null,
});
const need = (id: string, shelterId: string, remaining: Record<string, number>, over: Partial<BoardNeed> = {}): BoardNeed => ({
  id, shelterId, remaining, requested: remaining, flags: { womenChildren: false, elderly: false, wetNight: false },
  peopleTonight: 10, status: 'open', version: 1, createdAt: '2026-12-19T15:00:00Z', source: 'app', ...over,
});

describe('priority breakdown', () => {
  const cases: [string, BoardNeed, Shelter, ColdNight][] = [
    ['plain cold night', need('a', 'S', { blanket: 10 }), shelter('S'), night('cold')],
    ['severe, everything on', need('b', 'S', { blanket: 60, socks: 40 }, { flags: { womenChildren: true, elderly: true, wetNight: true } }), shelter('S'), night('severe_cold_wave')],
    ['women shelter by purpose', need('c', 'S', { cap: 3 }), shelter('S', 'women'), night('normal')],
    ['wet night from the night itself', need('d', 'S', { blanket: 1 }), shelter('S'), night('cold_wave', true)],
    ['odd count (half points)', need('e', 'S', { blanket: 3 }), shelter('S', 'family'), night('cold')],
    ['closed', need('f', 'S', { blanket: 3 }, { status: 'closed' }), shelter('S'), night('severe_cold_wave')],
  ];
  for (const [name, n, s, ni] of cases) {
    it(`the parts add up to core's priority(): ${name}`, () => {
      const b = priorityBreakdown(n, s, ni);
      expect(b.total).toBe(priority(n, s, ni));
      expect(b.parts.map((p) => p.key)).toEqual(['cold', 'unmet', 'women', 'elderly', 'wet']);
      for (const p of b.parts) expect(p.points).toBeLessThanOrEqual(p.max);
    });
  }
  it('marks which parts apply', () => {
    const b = priorityBreakdown(need('x', 'S', { blanket: 4 }, { flags: { womenChildren: false, elderly: true, wetNight: false } }), shelter('S'), night('cold'));
    expect(b.parts.filter((p) => p.on).map((p) => p.key)).toEqual(['cold', 'unmet', 'elderly']);
  });
});

describe('reasons and tones', () => {
  it('lists the flags in reading order, with review last', () => {
    const n = need('x', 'S', { blanket: 4 }, { flags: { womenChildren: true, elderly: true, wetNight: true }, needsReview: true });
    expect(reasonFlags(n, shelter('S'), night('cold'))).toEqual(['women', 'elderly', 'wet', 'review']);
  });
  it('a shelter kind or the night can raise a flag the need does not carry', () => {
    expect(reasonFlags(need('x', 'S', { blanket: 1 }), shelter('S', 'children'), night('cold', true))).toEqual(['women', 'wet']);
  });
  it('tone uses the 70 and 55 cut-offs and lets review win', () => {
    expect(scoreTone(80, false)).toBe('stop');
    expect(scoreTone(70, false)).toBe('stop');
    expect(scoreTone(60, false)).toBe('warn');
    expect(scoreTone(30, false)).toBe('idle');
    expect(scoreTone(90, true)).toBe('info');
  });
});

describe('ranking and tabs', () => {
  const spots = new Map<string, Shelter>([['A', shelter('A')], ['B', shelter('B', 'women')], ['C', shelter('C')]]);
  const needs = [
    need('n1', 'A', { blanket: 5 }, { flags: { womenChildren: false, elderly: true, wetNight: false } }),
    need('n2', 'B', { blanket: 5 }),
    need('n3', 'C', { blanket: 50, socks: 2 }, { needsReview: true, flags: { womenChildren: false, elderly: false, wetNight: true } }),
    need('n4', 'C', { blanket: 0 }),
    need('n5', 'C', { blanket: 9 }, { status: 'closed' }),
  ];
  const d: Record<string, string> = { A: 'North', B: 'South', C: 'North' };
  const args = { data: { needs, stock: [] as Stock[], activeClaims: [], night: night('cold') }, spots, districtOfSpot: (id: string) => d[id] ?? '', districtOfPoint: () => '' };

  it('ranks open needs with something missing, best score first, ties by most missing then id', () => {
    const rows = rankNeeds(args);
    expect(rows.map((r) => r.need.id)).toEqual(['n3', 'n2', 'n1']);
    expect(rows.map((r) => r.score)).toEqual([52, 38, 36]); // 25+20+7, 25+2.5+10 (women shelter), 25+2.5+8 (elderly)
  });
  it('never lists a closed need or one with nothing missing', () => {
    expect(rankNeeds(args).map((r) => r.need.id)).not.toContain('n4');
    expect(rankNeeds(args).map((r) => r.need.id)).not.toContain('n5');
    expect(metCount(needs)).toBe(2);
  });
  it('each tab keeps only its own needs', () => {
    const ids = (tab: (typeof NEED_TABS)[number]) => rankNeeds({ ...args, tab }).map((r) => r.need.id).sort();
    expect(ids('women')).toEqual(['n2']);
    expect(ids('elderly')).toEqual(['n1']);
    expect(ids('wet')).toEqual(['n3']);
    expect(ids('review')).toEqual(['n3']);
    expect(ids('all')).toEqual(['n1', 'n2', 'n3']);
    expect(tabCounts(args)).toEqual({ all: 3, women: 1, elderly: 1, wet: 1, review: 1 });
  });
  it('the district and item filters narrow the list and the tab counts together', () => {
    expect(rankNeeds({ ...args, filter: { district: 'South', item: '' } }).map((r) => r.need.id)).toEqual(['n2']);
    expect(rankNeeds({ ...args, filter: { district: '', item: 'socks' } }).map((r) => r.need.id)).toEqual(['n3']);
    expect(tabCounts({ ...args, filter: { district: 'North', item: '' } }).all).toBe(2);
    expect(rankNeeds({ ...args, filter: NO_FILTER })).toHaveLength(3);
  });
  it('matchesTab agrees with the shelter purpose for women and children', () => {
    expect(matchesTab(needs[1]!, spots.get('B')!, night('cold'), 'women')).toBe(true);
    expect(matchesTab(needs[0]!, spots.get('A')!, night('cold'), 'women')).toBe(false);
  });
});

describe('district list', () => {
  it('lists every label in the shelter data, the 11 DUSIB labels plus Unknown, even with no need', () => {
    const labels = districtLabels(SHELTERS);
    expect(labels).toHaveLength(12);
    expect(labels[labels.length - 1]).toBe('Unknown');
    for (const l of ['Central', 'East', 'New Delhi', 'North', 'North East', 'North West', 'Shahdara', 'South', 'South East', 'South West', 'West']) expect(labels).toContain(l);
    for (const s of SHELTERS) expect(labels).toContain(s.district);
  });
  it('shows zero for a district with no open need and counts a blank district under Unknown', () => {
    const labels = districtLabels(SHELTERS);
    const out = openByDistrict(labels, [need('a', 'S1', { blanket: 3 }), need('b', 'S2', { blanket: 3 }), need('c', 'S2', { blanket: 0 }), need('d', 'S3', { blanket: 3 }, { status: 'closed' })], (id) => ({ S1: 'West', S2: '' }[id] ?? 'West'));
    const get = (l: string) => out.find((x) => x.label === l)!.open;
    expect(out.map((x) => x.label)).toEqual(labels);
    expect(get('West')).toBe(1);
    expect(get('Unknown')).toBe(1);
    expect(get('Shahdara')).toBe(0);
  });
  it('adds a label the data has that is not one of the 11, before Unknown', () => {
    const labels = districtLabels([{ district: 'Old Delhi' }, { district: 'North' }]);
    expect(labels.slice(-2)).toEqual(['Old Delhi', 'Unknown']);
  });
});

describe('nearest stock', () => {
  const points = [{ id: 'P1', lat: 28.61, lon: 77.2 }, { id: 'P2', lat: 28.7, lon: 77.2 }, { id: 'P3', lat: 28.9, lon: 77.2 }];
  const stock: Stock[] = [
    { pointId: 'P1', available: { blanket: 5 }, version: 1 },
    { pointId: 'P2', available: { blanket: 30, socks: 4 }, version: 1 },
    { pointId: 'P3', available: { blanket: 99 }, version: 1 },
  ];
  const n = need('n', 'S', { blanket: 20, socks: 10, cap: 2 });
  it('takes the nearest point that covers everything, else the one with most stock', () => {
    const out = nearestStock(n, { lat: 28.6, lon: 77.2 }, stock, points);
    const by = Object.fromEntries(out.map((o) => [o.item, o]));
    expect(by.blanket).toMatchObject({ pointId: 'P2', covers: true });
    expect(by.socks).toMatchObject({ pointId: 'P2', covers: false, have: 4 });
    expect(by.cap).toMatchObject({ pointId: null, have: 0 });
    expect(by.blanket!.km).toBeGreaterThan(0);
  });
  it('no known location: no distance, still a pick; most missing item first; limited', () => {
    const out = nearestStock(n, null, stock, points, 2);
    expect(out).toHaveLength(2);
    expect(out[0]!.item).toBe('blanket');
    expect(out.every((o) => o.km === null)).toBe(true);
  });
});

describe('coverage lookup', () => {
  it('returns the newest drop at a spot', () => {
    const c = [{ spotId: 'K1', at: '2026-12-19T21:00:00Z' }, { spotId: 'K1', at: '2026-12-19T23:00:00Z' }, { spotId: 'K2', at: '2026-12-19T23:30:00Z' }];
    expect(coverageFor('K1', c)?.at).toBe('2026-12-19T23:00:00Z');
    expect(coverageFor('K9', c)).toBeUndefined();
    expect(coverageFor('K1')).toBeUndefined();
  });
});

describe('needs and map strings', () => {
  const BRAND = new Set(['DUSIB', 'Google', 'Maps', 'Apple', 'OpenStreetMap']);
  for (const [name, en, hi] of [['needs', enText, hiText], ['map', enMap, hiMap]] as const) {
    it(`${name}: same keys in both languages, Latin digits, no Devanagari in English, no English words in Hindi`, () => {
      const e = en as Record<string, string>; const h = hi as Record<string, string>;
      expect(Object.keys(e).sort()).toEqual(Object.keys(h).sort());
      expect(Object.values(e).filter((v) => /[\u0900-\u097F]/.test(v))).toEqual([]);
      expect(Object.values(h).filter((v) => /[\u0966-\u096F]/.test(v))).toEqual([]);
      const leak = Object.entries(h).flatMap(([k, v]) => {
        const words = v.replace(/\{\w+\}/g, '').match(/[A-Za-z][A-Za-z0-9.-]{2,}/g) ?? [];
        const bad = words.filter((w) => !BRAND.has(w));
        return bad.length ? [`${k}: ${bad.join(' ')}`] : [];
      });
      expect(leak).toEqual([]);
      for (const [k, v] of Object.entries(e)) expect([...v.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort(), `placeholders of ${k}`).toEqual([...h[k]!.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort());
    });
  }
});
