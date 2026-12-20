import { describe, expect, it } from 'vitest';
import type { Shelter } from '@br/core';
import { ALL_LAYERS, buildPlaces, filterPlaces, latestReport, locationSummary, markerRadius, needBand, placeNav, sortPlaces, unmetBySpot } from '../src/lib/map-view';
import { CLUSTERS, POINTS, SHELTERS, districtOfPoint, districtOfSpot } from '../src/data';
import type { BoardNeed, Cluster } from '../src/types';

const sh = (id: string, over: Partial<Shelter> = {}): Shelter => ({ id, name: `Shelter ${id}`, district: 'North', purpose: 'general', capacity: 50, lat: 28.7, lon: 77.2, locationKnown: true, kind: 'tent', ...over });
const cl = (id: string, over: Partial<Cluster> = {}): Cluster => ({ id, name: `Spot ${id}`, nameHi: `ठिकाना ${id}`, lat: 28.63456, lon: 77.22123, approxPeople: 20, kind: 'street', ...over });
const need = (id: string, shelterId: string, remaining: Record<string, number>, status: 'open' | 'closed' = 'open'): BoardNeed => ({
  id, shelterId, remaining, requested: remaining, flags: { womenChildren: false, elderly: false, wetNight: false }, peopleTonight: 5, status, version: 1, createdAt: '2026-12-19T15:00:00Z', source: 'app',
});
const d = { districtOfPoint: () => 'South', districtOfSpot: () => 'West' };

describe('places', () => {
  const places = buildPlaces({
    shelters: [sh('A'), sh('B', { locationKnown: false, lat: null, lon: null, kind: 'permanent' })],
    points: [{ id: 'P1', name: 'Demo collection point: Gurudwara', lat: 28.6, lon: 77.2 }],
    clusters: [cl('K1'), cl('K2', { sensitive: true })],
    needs: [need('n1', 'A', { blanket: 7, socks: 3 }), need('n2', 'A', { cap: 2 }), need('n3', 'K1', { blanket: 40 }), need('n4', 'B', { blanket: 9 }, 'closed')],
    ...d,
  });
  const by = (id: string) => places.find((p) => p.id === id)!;

  it('puts every shelter in the list, located or not, with its layer and optional fields', () => {
    expect(places.filter((p) => p.layer === 'shelter')).toHaveLength(2);
    expect(by('A')).toMatchObject({ located: true, shelterKind: 'tent', purpose: 'general', capacity: 50, simulated: false });
    expect(by('B')).toMatchObject({ located: false, lat: null, lon: null, shelterKind: 'permanent' });
  });
  it('adds up what is missing per place and ignores closed needs', () => {
    expect(by('A').unmet).toBe(12);
    expect(by('A').needId).toBe('n1');
    expect(by('K1').unmet).toBe(40);
    expect(by('B').unmet).toBe(0);
    expect(unmetBySpot([need('x', 'S', { blanket: 0 })]).size).toBe(0);
  });
  it('strips the demo prefix from a collection point and labels points and spots as simulated', () => {
    expect(by('P1').name).toBe('Gurudwara');
    expect(by('P1').simulated).toBe(true);
    expect(by('K1').simulated).toBe(true);
  });
  it('blurs a sensitive spot: rounded to 2 decimals, no name, area only, no Navigate', () => {
    const k2 = by('K2');
    expect(k2).toMatchObject({ areaOnly: true, name: '', lat: 28.63, lon: 77.22 });
    expect(k2.nameHi).toBeUndefined();
    expect(placeNav(k2)).toBeNull();
    expect(placeNav(by('K1'))).not.toBeNull();
  });
  it('gives Navigate links (Google, Apple, geo) only to a located place', () => {
    const n = placeNav(by('A'))!;
    expect(n.google).toContain('google.com/maps');
    expect(n.apple).toContain('maps.apple.com');
    expect(n.geo.startsWith('geo:28.7,77.2')).toBe(true);
    expect(placeNav(by('B'))).toBeNull();
  });
  it('never places a sensitive spot with the exact bundled coordinates', () => {
    const real = buildPlaces({ shelters: [], points: [], clusters: CLUSTERS, needs: [], ...d });
    for (const c of CLUSTERS.filter((x) => x.sensitive)) {
      const p = real.find((x) => x.id === c.id)!;
      expect(p.areaOnly).toBe(true);
      expect(p.name).toBe('');
      expect(String(p.lat).split('.')[1]?.length ?? 0).toBeLessThanOrEqual(2);
    }
  });
});

describe('filters and order', () => {
  const places = buildPlaces({
    shelters: [sh('A'), sh('B', { kind: 'permanent', district: 'South' }), sh('C', { locationKnown: false, lat: null, lon: null, kind: 'porta-cabin', agency: 'Seva Trust' })],
    points: [{ id: 'P1', name: 'Hall', lat: 28.6, lon: 77.2 }], clusters: [cl('K1')], needs: [need('n', 'B', { blanket: 20 })], ...d,
  });
  it('layers switch whole groups on and off', () => {
    expect(filterPlaces(places, { layers: new Set(['point']), kind: 'all', district: '', q: '' }).map((p) => p.id)).toEqual(['P1']);
    expect(filterPlaces(places, { layers: new Set(), kind: 'all', district: '', q: '' })).toEqual([]);
    expect(filterPlaces(places, { layers: ALL_LAYERS, kind: 'all', district: '', q: '' })).toHaveLength(5);
  });
  it('shelter type filters shelters only, never points or spots', () => {
    const ids = filterPlaces(places, { layers: ALL_LAYERS, kind: 'tent', district: '', q: '' }).map((p) => p.id).sort();
    expect(ids).toEqual(['A', 'K1', 'P1']);
  });
  it('district and search (name or agency, any case)', () => {
    expect(filterPlaces(places, { layers: ALL_LAYERS, kind: 'all', district: 'South', q: '' }).map((p) => p.id).sort()).toEqual(['B', 'P1']);
    expect(filterPlaces(places, { layers: ALL_LAYERS, kind: 'all', district: '', q: 'seva' }).map((p) => p.id)).toEqual(['C']);
  });
  it('sorts places with a need first, then located before not located, ties by name', () => {
    expect(sortPlaces(places).map((p) => p.id)).toEqual(['B', 'A', 'K1', 'P1', 'C']);
  });
});

describe('honest numbers', () => {
  it('counts shelters with and without a published location from the real data', () => {
    const s = locationSummary(SHELTERS);
    expect(s.total).toBe(SHELTERS.length);
    expect(s.known + s.unknown).toBe(s.total);
    expect(s.known).toBeGreaterThan(0);
    expect(s.unknown).toBeGreaterThan(0);
    const places = buildPlaces({ shelters: SHELTERS, points: POINTS, clusters: CLUSTERS, needs: [], districtOfPoint, districtOfSpot });
    expect(places.filter((p) => p.layer === 'shelter' && p.located)).toHaveLength(s.known);
    expect(places.filter((p) => p.layer === 'shelter')).toHaveLength(s.total);
  });
  it('the latest report date is read from the data, never invented', () => {
    expect(latestReport([{ lastReported: '2026-12-17' }, { lastReported: '2026-12-18' }, {}])).toBe('2026-12-18');
    expect(latestReport([{}, { lastReported: 'soon' }])).toBeNull();
  });
  it('marker size grows with what is missing and stays between 5 and 16 px', () => {
    expect(markerRadius(0)).toBe(5);
    expect(markerRadius(8)).toBeGreaterThan(markerRadius(0));
    expect(markerRadius(10_000)).toBe(16);
    expect([needBand(0), needBand(1), needBand(29), needBand(30)]).toEqual(['none', 'some', 'some', 'high']);
  });
});
