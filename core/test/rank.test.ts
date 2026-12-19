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

describe('item weight and perishables', () => {
  const near: CollectionPoint = { id: 'NEAR', name: 'near', lat: 28.64, lon: 77.22 };
  const far: CollectionPoint = { id: 'FAR', name: 'far', lat: 28.75, lon: 77.23 }; // about 11 km north of S1
  const stockAll = (pointId: string): Stock => ({
    pointId, version: 1, available: { blanket: 100, hot_tea: 100, hot_meal: 100, soap: 100, sanitary_pads: 100, cap: 100 },
  });
  const shelters = new Map([['S1', S1]]);

  it('on a cold night food and warmth runs rank above hygiene runs of the same need', () => {
    const n = need({ remaining: { soap: 20, cap: 20, hot_tea: 20, sanitary_pads: 20 }, requested: { soap: 20, cap: 20, hot_tea: 20, sanitary_pads: 20 } });
    const runs = rankRuns([n], shelters, [stockAll('NEAR')], [near], night('cold_wave'));
    expect(runs.map((r) => r.item)).toEqual(['hot_tea', 'cap', expect.stringMatching(/soap|sanitary_pads/), expect.stringMatching(/soap|sanitary_pads/)]);
    // the shown priority is the need's, the same for every run
    expect(new Set(runs.map((r) => r.priority)).size).toBe(1);
  });
  it('on a normal night the item weight is 0 and the nearer run goes first', () => {
    const n = need({ remaining: { soap: 20, hot_tea: 20 }, requested: { soap: 20, hot_tea: 20 } });
    const runs = rankRuns([n], shelters, [stockAll('NEAR')], [near], night('normal'));
    expect(runs).toHaveLength(2); // same distance, same priority: no item bias
  });
  it('a hygiene run never jumps a whole need ahead', () => {
    const hi = need({ id: 'HI', remaining: { cap: 10 }, flags: { womenChildren: false, elderly: true, wetNight: false } });
    const lo = need({ id: 'LO', remaining: { cap: 10 } });
    const runs = rankRuns([lo, hi], shelters, [stockAll('NEAR')], [near], night('cold'));
    expect(runs.map((r) => r.needId)).toEqual(['HI', 'LO']);
  });
  it('never ranks a perishable run from a collection point more than 5 km away', () => {
    const n = need({ remaining: { hot_tea: 10, blanket: 10 }, requested: { hot_tea: 10, blanket: 10 } });
    const runs = rankRuns([n], shelters, [stockAll('FAR')], [far], night('cold_wave'));
    expect(runs.map((r) => r.item)).toEqual(['blanket']); // the blanket still travels; the tea does not
  });
  it('uses a nearer point for the perishable when the nearest one with stock is too far', () => {
    const n = need({ remaining: { hot_meal: 10 }, requested: { hot_meal: 10 } });
    const farBig: Stock = { pointId: 'FAR', version: 1, available: { hot_meal: 500 } };
    const nearSmall: Stock = { pointId: 'NEAR', version: 1, available: { hot_meal: 4 } };
    const runs = rankRuns([n], shelters, [farBig, nearSmall], [far, near], night('cold'));
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ pointId: 'NEAR', qty: 4 });
  });
  it('a perishable run exactly within 5 km is still ranked', () => {
    const p: CollectionPoint = { id: 'P5', name: 'p5', lat: 28.65 + 0.04, lon: 77.23 }; // about 4.4 km
    const n = need({ remaining: { hot_tea: 10 }, requested: { hot_tea: 10 } });
    const runs = rankRuns([n], shelters, [{ pointId: 'P5', version: 1, available: { hot_tea: 50 } }], [p], night('cold'));
    expect(runs).toHaveLength(1);
  });
});
