import { describe, it, expect } from 'vitest';
import { nearest, nearestHospitals, nearestPolice, nearestShelters, mapsLinks, type OccupancyEntry } from '../src/nearby.js';
import { readFileSync } from 'node:fs';
import { EVERY_RUN_HELPLINES, telUri, telDigits, smsUri, placeShareText, is24x7, nearestEmergencyHospitals, nearestShelterWithSpace, approxKm } from '../src/nearby.js';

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

const dataFile = (n: string) => JSON.parse(readFileSync(new URL(`../../data/${n}.json`, import.meta.url), 'utf8'));

describe('tel and sms hand-offs', () => {
  it('telUri keeps digits and a leading +, takes the first of several numbers, rejects junk', () => {
    expect(telUri('011-2337 8789')).toBe('tel:01123378789');
    expect(telUri('+91 98765 43210')).toBe('tel:+919876543210');
    expect(telUri('011-111111; 011-222222')).toBe('tel:011111111');
    expect(telUri('112')).toBe('tel:112');
    expect(telUri('12')).toBeNull();
    expect(telUri('call us')).toBeNull();
    expect(telUri(null)).toBeNull();
    expect(telUri('1234567890123456789')).toBeNull();
    expect(telDigits('(011) 23-37')).toBe('0112337');
  });
  it('smsUri encodes the body, caps its length, and allows no recipient', () => {
    const u = smsUri(null, 'Near AIIMS & gate 2: 3 people\nसर्दी');
    expect(u.startsWith('sms:?&body=')).toBe(true);
    expect(decodeURIComponent(u.split('body=')[1]!)).toBe('Near AIIMS & gate 2: 3 people\nसर्दी');
    expect(smsUri('98765 43210', 'x').startsWith('sms:9876543210?&body=')).toBe(true);
    expect(decodeURIComponent(smsUri(null, 'a'.repeat(900)).split('body=')[1]!).length).toBe(450);
  });
  it('placeShareText never contains anything but the place', () => {
    const t = placeShareText('  AIIMS \n Emergency ', { lat: 28.5672, lon: 77.21 });
    expect(t).toBe('AIIMS Emergency: https://www.google.com/maps/search/?api=1&query=28.5672,77.21');
    expect(() => placeShareText('x', { lat: 99, lon: 0 })).toThrow(RangeError);
  });
});

describe('nearestEmergencyHospitals', () => {
  const hs = [
    { id: 'clinic', name: 'clinic', lat: here.lat + 0.001, lon: here.lon, kind: 'clinic', emergency: true },
    { id: 'no', name: 'no', lat: here.lat + 0.002, lon: here.lon, kind: 'hospital', emergency: false },
    { id: 'unk-near', name: 'unk-near', lat: here.lat + 0.005, lon: here.lon, kind: 'hospital', emergency: null },
    { id: '24h', name: '24h', lat: here.lat + 0.02, lon: here.lon, kind: 'hospital', emergency: null, openingHours: '24/7' },
    { id: 'yes-far', name: 'yes-far', lat: here.lat + 0.05, lon: here.lon, kind: 'hospital', emergency: true },
  ];
  it('orders confirmed, then 24/7, then unknown; drops clinics and emergency=no', () => {
    const r = nearestEmergencyHospitals(here, hs, 5);
    expect(r.map((c) => c.place.id)).toEqual(['yes-far', '24h', 'unk-near']);
    expect(r.map((c) => c.emergency)).toEqual(['confirmed', 'unverified', 'unverified']);
    expect(r[1]!.open24x7).toBe(true);
  });
  it('is24x7 is strict', () => {
    expect(is24x7('24/7')).toBe(true);
    expect(is24x7('Mo-Fr 08:30-16:00')).toBe(false);
    expect(is24x7(null)).toBe(false);
  });
  it('works on the real file and flags non-confirmed hospitals unverified', () => {
    const items = dataFile('hospitals').items;
    const r = nearestEmergencyHospitals({ lat: 28.6139, lon: 77.209 }, items, 3);
    expect(r).toHaveLength(3);
    for (const c of r) {
      expect(c.place.emergency).not.toBe(false);
      expect(c.emergency === 'confirmed').toBe(c.place.emergency === true);
    }
  });
});

describe('nearestShelterWithSpace', () => {
  const sh = [
    { id: 'S001', name: 'full', lat: here.lat + 0.01, lon: here.lon, capacity: 50, purpose: 'general' },
    { id: 'S002', name: 'unknown', lat: here.lat + 0.02, lon: here.lon, capacity: 50, purpose: 'general' },
    { id: 'S003', name: 'space-far', lat: here.lat + 0.05, lon: here.lon, capacity: 50, purpose: 'general' },
    { id: 'S004', name: 'rehab', lat: here.lat + 0.001, lon: here.lon, capacity: 50, purpose: 'deaddiction' },
    { id: 'S005', name: 'nolocation', lat: here.lat, lon: here.lon, capacity: 50, purpose: 'general', locationKnown: false },
  ];
  const occ = { asOf: '2026-12-18', byShelter: { '001': { capacity: 50, dayCount: 50, nightCount: 50 }, '003': { capacity: 50, dayCount: 10, nightCount: 20 } } };
  it('space first, then unknown, then full; skips rehab and unlocated', () => {
    const r = nearestShelterWithSpace(here, sh, occ, 5);
    expect(r.map((c) => [c.place.id, c.status])).toEqual([['S003', 'space'], ['S002', 'unknown'], ['S001', 'full']]);
    expect(r[0]!.place.freeBeds).toBe(30);
    expect(r[0]!.place.asOf).toBe('2026-12-18');
  });
  it('without occupancy nothing is called "space" or "full"', () => {
    expect(nearestShelterWithSpace(here, sh, null, 5).every((c) => c.status === 'unknown')).toBe(true);
  });
});

describe('approxKm', () => {
  it('rounds honestly', () => {
    expect(approxKm(0.04)).toEqual({ value: 100, unit: 'm' });
    expect(approxKm(0.37)).toEqual({ value: 400, unit: 'm' });
    expect(approxKm(2.26)).toEqual({ value: 2.3, unit: 'km' });
    expect(approxKm(NaN)).toEqual({ value: 0, unit: 'm' });
  });
});

describe('data/emergency.json', () => {
  const em = dataFile('emergency');
  it('every-run helplines match the data file, are official, and have tel links', () => {
    expect([...EVERY_RUN_HELPLINES]).toEqual(em.everyRun.numbers);
    for (const n of EVERY_RUN_HELPLINES) {
      expect(em.numbers[n].status, n).toBe('official');
      expect(telUri(n)).toBe(`tel:${n}`);
    }
  });
  it('every number has a status and a source, and 108 is not invented', () => {
    for (const [n, v] of Object.entries<any>(em.numbers)) {
      expect(['official', 'secondary', 'unverified'], n).toContain(v.status);
      expect(v.source, n).toMatch(/^https:\/\//);
    }
    expect(em.numbers['108']).toBeUndefined();
    expect(JSON.stringify(em.situations)).not.toContain('"108"');
  });
  it('the DUSIB landlines are flagged unverified', () => {
    expect(em.numbers['011-23378789'].status).toBe('unverified');
    expect(em.numbers['011-23370560'].status).toBe('unverified');
  });
  it('hospital and police files contain no non-Devanagari Hindi names', () => {
    for (const f of ['hospitals', 'police-stations']) {
      for (const x of dataFile(f).items) if (x.nameHi) expect(x.nameHi).toMatch(/[\u0900-\u097F]/);
    }
  });
});
