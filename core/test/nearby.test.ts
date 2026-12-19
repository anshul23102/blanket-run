import { describe, it, expect } from 'vitest';
import { nearest, nearestHospitals, nearestPolice, nearestShelters, mapsLinks, type OccupancyEntry } from '../src/nearby.js';

const here = { lat: 28.6563, lon: 77.241 }; // Jama Masjid
const at = (dLat: number, extra: { id?: string | number } = {}): { lat: number; lon: number; id?: string | number } => ({ lat: here.lat + dLat, lon: here.lon, ...extra });

describe('nearest', () => {
  it('orders by distance and attaches km', () => {
    const r = nearest(here, [at(0.03, { id: 'far' }), at(0.01, { id: 'near' }), at(0.02, { id: 'mid' })], 3);
    expect(r.map((x) => x.id)).toEqual(['near', 'mid', 'far']);
    expect(r[0]!.km).toBeGreaterThan(1.0);
    expect(r[0]!.km).toBeLessThan(1.2);
  });
  it('limits to n and defaults to 3', () => {
    const items = [1, 2, 3, 4, 5].map((i) => at(i / 100, { id: i }));
    expect(nearest(here, items)).toHaveLength(3);
    expect(nearest(here, items, 2)).toHaveLength(2);
    expect(nearest(here, items, 0)).toEqual([]);
  });
  it('breaks ties deterministically (input order)', () => {
    const r = nearest(here, [at(0.01, { id: 'a' }), at(0.01, { id: 'b' }), at(0.01, { id: 'c' })], 3);
    expect(r.map((x) => x.id)).toEqual(['a', 'b', 'c']);
  });
  it('ignores items with null, NaN or missing coordinates', () => {
    const items: any[] = [{ id: 'n', lat: null, lon: null }, { id: 'nan', lat: NaN, lon: 77 }, { id: 'u' }, at(0.05, { id: 'ok' })];
    expect(nearest(here, items).map((x) => x.id)).toEqual(['ok']);
  });
  it('does not mutate the input', () => {
    const items = [at(0.03), at(0.01)];
    const copy = JSON.stringify(items);
    nearest(here, items);
    expect(JSON.stringify(items)).toBe(copy);
  });
  it('is fast on 400 items', () => {
    const items = Array.from({ length: 400 }, (_, i) => ({ id: i, lat: 28.4 + (i % 20) * 0.024, lon: 76.84 + Math.floor(i / 20) * 0.025 }));
    const t = performance.now();
    for (let i = 0; i < 100; i++) nearest(here, items, 3);
    expect(performance.now() - t).toBeLessThan(500);
  });
});

describe('nearestHospitals', () => {
  const hs = [
    { id: 'no', lat: here.lat + 0.001, lon: here.lon, emergency: false },
    { id: 'unk', lat: here.lat + 0.02, lon: here.lon, emergency: null },
    { id: 'yes-far', lat: here.lat + 0.05, lon: here.lon, emergency: true },
    { id: 'yes-near', lat: here.lat + 0.03, lon: here.lon, emergency: true },
  ];
  it('emergencyOnly never returns emergency=false, prefers true over null', () => {
    const r = nearestHospitals(here, hs);
    expect(r.map((x) => x.id)).toEqual(['yes-near', 'yes-far', 'unk']);
  });
  it('a confirmed-emergency hospital beats a nearer unknown one', () => {
    expect(nearestHospitals(here, hs, { n: 1 })[0]!.id).toBe('yes-near');
  });
  it('emergencyOnly=false returns all, nearest first', () => {
    expect(nearestHospitals(here, hs, { emergencyOnly: false, n: 4 }).map((x) => x.id)).toEqual(['no', 'unk', 'yes-near', 'yes-far']);
  });
  it('treats missing emergency field as unknown', () => {
    const r = nearestHospitals(here, [{ id: 'x', lat: here.lat, lon: here.lon }]);
    expect(r).toHaveLength(1);
  });
});

describe('nearestPolice', () => {
  it('returns nearest stations', () => {
    expect(nearestPolice(here, [at(0.02, { id: 'b' }), at(0.01, { id: 'a' })], 1)[0]!.id).toBe('a');
  });
});

describe('nearestShelters', () => {
  const shelters = [
    { id: 'S001', lat: here.lat + 0.01, lon: here.lon, capacity: 100 },
    { id: 'S002', lat: here.lat + 0.02, lon: here.lon, capacity: 50 },
    { id: 'S003', lat: here.lat + 0.03, lon: here.lon, capacity: 80 },
    { id: 'S004', lat: here.lat + 0.04, lon: here.lon, capacity: null },
  ];
  const occ: Record<string, OccupancyEntry | null> = {
    '001': { capacity: 100, dayCount: 10, nightCount: 60 },
    '002': { capacity: 50, dayCount: null, nightCount: null },
    '003': null,
    '004': { capacity: null, dayCount: null, nightCount: 20 },
  };
  it('free beds = capacity - last night count', () => {
    const r = nearestShelters(here, shelters, { byShelter: occ, asOf: '2026-12-19T10:21:48+05:30' }, 4);
    expect(r[0]!.freeBeds).toBe(40);
    expect(r[0]!.asOf).toBe('2026-12-19T10:21:48+05:30');
  });
  it('unknown occupancy is null, never 0', () => {
    const r = nearestShelters(here, shelters, { byShelter: occ }, 4);
    expect(r[1]!.freeBeds).toBeNull(); // no night count
    expect(r[2]!.freeBeds).toBeNull(); // null entry
    expect(r[3]!.freeBeds).toBeNull(); // capacity unknown
  });
  it('no occupancy at all -> null, asOf null', () => {
    const r = nearestShelters(here, shelters, undefined, 1);
    expect(r[0]!.freeBeds).toBeNull();
    expect(r[0]!.asOf).toBeNull();
  });
  it('over-capacity floors at 0 (a real known zero)', () => {
    const r = nearestShelters(here, [shelters[0]!], { byShelter: { '001': { capacity: 100, dayCount: 0, nightCount: 130 } } }, 1);
    expect(r[0]!.freeBeds).toBe(0);
  });
  it('falls back to shelter.capacity when feed capacity is null', () => {
    const r = nearestShelters(here, [shelters[0]!], { byShelter: { '001': { capacity: null, dayCount: null, nightCount: 30 } } }, 1);
    expect(r[0]!.freeBeds).toBe(70);
  });
  it('accepts a bare byShelter map and keys by id with or without S prefix', () => {
    const r = nearestShelters(here, [shelters[0]!], { '001': { capacity: 100, dayCount: null, nightCount: 1 } } as any, 1);
    expect(r[0]!.freeBeds).toBe(99);
  });
});

describe('mapsLinks', () => {
  it('matches nav.ts link formats', () => {
    const l = mapsLinks({ lat: 28.6563, lon: 77.241 }, 'Jama Masjid');
    expect(l.google).toBe('https://www.google.com/maps/dir/?api=1&destination=28.6563,77.241&travelmode=two-wheeler&dir_action=navigate');
    expect(l.apple).toBe('https://maps.apple.com/?daddr=28.6563,77.241&dirflg=d');
    expect(l.geo).toBe('geo:28.6563,77.241?q=28.6563,77.241(Jama%20Masjid)');
  });
  it('rejects invalid coordinates', () => {
    expect(() => mapsLinks({ lat: 91, lon: 0 })).toThrow(RangeError);
  });
});
