import { describe, it, expect } from 'vitest';
import { priority, rankRuns } from '../src/rank.js';
import { haversineKm } from '../src/geo.js';
import type { Need, Shelter, ColdNight, Stock, CollectionPoint } from '../src/types.js';

const night = (level: ColdNight['level']): ColdNight => ({ date: '2026-12-18', minTempC: 5, departureC: null, wet: false, level });

const shelter = (id: string, lat: number | null, lon: number | null, purpose: Shelter['purpose'] = 'general'): Shelter => ({
  id, name: id, district: 'Central', purpose, capacity: 100, lat, lon, locationKnown: lat !== null && lon !== null,
});

const need = (over: Partial<Need> = {}): Need => ({
  id: 'N1', shelterId: 'S1', remaining: { blanket: 10 }, requested: { blanket: 10 },
  flags: { womenChildren: false, elderly: false, wetNight: false },
  peopleTonight: 40, status: 'open', version: 1, createdAt: '2026-12-18T18:00:00Z', source: 'app', ...over,
});

const S1 = shelter('S1', 28.65, 77.23);

describe('haversineKm', () => {
  it('is 0 for the same point and about 11.1 km per 0.1 deg latitude', () => {
    expect(haversineKm({ lat: 28.6, lon: 77.2 }, { lat: 28.6, lon: 77.2 })).toBe(0);
    expect(haversineKm({ lat: 28.6, lon: 77.2 }, { lat: 28.7, lon: 77.2 })).toBeCloseTo(11.12, 1);
  });
});

describe('priority', () => {
  it('rises with the cold level', () => {
    const levels: ColdNight['level'][] = ['normal', 'cold', 'cold_wave', 'severe_cold_wave'];
    const scores = levels.map((l) => priority(need(), S1, night(l)));
    for (let i = 1; i < scores.length; i++) expect(scores[i]).toBeGreaterThan(scores[i - 1]);
  });
  it('rises with the unmet count', () => {
    const a = priority(need({ remaining: { blanket: 5 } }), S1, night('cold'));
    const b = priority(need({ remaining: { blanket: 20 } }), S1, night('cold'));
    expect(b).toBeGreaterThan(a);
  });
  it('each flag alone strictly increases it', () => {
    const base = priority(need(), S1, night('cold'));
    for (const flag of ['womenChildren', 'elderly', 'wetNight'] as const) {
      const flags = { womenChildren: false, elderly: false, wetNight: false, [flag]: true };
      expect(priority(need({ flags }), S1, night('cold'))).toBeGreaterThan(base);
    }
  });
  it('is capped at 100', () => {
    const n = need({ remaining: { blanket: 5000, jacket_child: 5000 }, flags: { womenChildren: true, elderly: true, wetNight: true } });
    const p = priority(n, shelter('S1', 28.65, 77.23, 'women'), { ...night('severe_cold_wave'), wet: true });
    expect(p).toBeLessThanOrEqual(100);
    expect(p).toBe(100);
  });
  it('a closed need gives 0', () => {
    expect(priority(need({ status: 'closed' }), S1, night('severe_cold_wave'))).toBe(0);
  });
});

describe('rankRuns', () => {
  const P1: CollectionPoint = { id: 'P1', name: 'P1', lat: 28.64, lon: 77.22 };

  it('never proposes a qty above min(stock, remaining)', () => {
    const needs = [need({ remaining: { blanket: 10, socks: 3 } })];
    const stock: Stock[] = [{ pointId: 'P1', available: { blanket: 4, socks: 50 }, version: 1 }];
    const runs = rankRuns(needs, new Map([['S1', S1]]), stock, [P1], night('cold_wave'));
    expect(runs.length).toBe(2);
    for (const r of runs) {
      const cap = Math.min(stock[0].available[r.item] ?? 0, needs[0].remaining[r.item] ?? 0);
      expect(r.qty).toBeGreaterThan(0);
      expect(r.qty).toBeLessThanOrEqual(cap);
    }
    expect(runs.find((r) => r.item === 'blanket')!.qty).toBe(4);
    expect(runs.find((r) => r.item === 'socks')!.qty).toBe(3);
  });

  it('skips shelters with locationKnown:false', () => {
    const unknown = shelter('S2', null, null);
    const runs = rankRuns([need({ id: 'N2', shelterId: 'S2' })], new Map([['S2', unknown]]),
      [{ pointId: 'P1', available: { blanket: 50 }, version: 1 }], [P1], night('cold_wave'));
    expect(runs).toEqual([]);
  });

  it('breaks ties by shorter distance', () => {
    const near = shelter('SN', 28.645, 77.225);
    const far = shelter('SF', 28.75, 77.30);
    const needs = [need({ id: 'NF', shelterId: 'SF' }), need({ id: 'NN', shelterId: 'SN' })];
    const runs = rankRuns(needs, new Map([['SN', near], ['SF', far]]),
      [{ pointId: 'P1', available: { blanket: 100 }, version: 1 }], [P1], night('cold'));
    expect(runs.map((r) => r.needId)).toEqual(['NN', 'NF']);
    expect(runs[0].priority).toBe(runs[1].priority);
    expect(runs[0].distanceKm).toBeLessThan(runs[1].distanceKm);
  });

  it('puts the higher priority first even when it is farther', () => {
    const near = shelter('SN', 28.645, 77.225);
    const far = shelter('SF', 28.75, 77.30);
    const needs = [need({ id: 'NN', shelterId: 'SN' }), need({ id: 'NF', shelterId: 'SF', flags: { womenChildren: true, elderly: false, wetNight: false } })];
    const runs = rankRuns(needs, new Map([['SN', near], ['SF', far]]),
      [{ pointId: 'P1', available: { blanket: 100 }, version: 1 }], [P1], night('cold'));
    expect(runs[0].needId).toBe('NF');
  });

  it('returns [] when there is no stock', () => {
    expect(rankRuns([need()], new Map([['S1', S1]]), [], [P1], night('severe_cold_wave'))).toEqual([]);
    expect(rankRuns([need()], new Map([['S1', S1]]), [{ pointId: 'P1', available: { blanket: 0 }, version: 1 }], [P1], night('severe_cold_wave'))).toEqual([]);
  });

  it('skips closed needs', () => {
    const runs = rankRuns([need({ status: 'closed' })], new Map([['S1', S1]]),
      [{ pointId: 'P1', available: { blanket: 100 }, version: 1 }], [P1], night('cold'));
    expect(runs).toEqual([]);
  });
});
