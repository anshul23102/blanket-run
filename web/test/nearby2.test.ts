import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { AREAS, parseOccupancy, pickNearby } from '../src/components/NearbyHelp';
import { numberStatus } from '../src/components/EmergencySheet';
import en from '../src/i18n/nearby2.en.json';
import hi from '../src/i18n/nearby2.hi.json';

const file = (n: string) => JSON.parse(readFileSync(new URL(`../../data/${n}.json`, import.meta.url), 'utf8'));

describe('nearby2 strings', () => {
  it('Hindi and English have the same keys, no empty values, same {placeholders}', () => {
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const k of Object.keys(en) as (keyof typeof en)[]) {
      expect(en[k].length, k).toBeGreaterThan(0);
      expect(hi[k].length, k).toBeGreaterThan(0);
      expect(ph(hi[k]), k).toBe(ph(en[k]));
    }
  });
  it('Hindi strings contain Devanagari wherever English has words', () => {
    for (const k of ['nearby2.privacy', 'nearby2.denied', 'nearby2.emerg_unverified', 'nearby2.bed_unknown']) {
      expect(hi[k as keyof typeof hi]).toMatch(/[\u0900-\u097F]/);
    }
  });
  it('the privacy line says the position is not sent or saved', () => {
    expect(en['nearby2.privacy']).toMatch(/never sent/);
    expect(en['nearby2.privacy']).toMatch(/saved/);
  });
});

describe('parseOccupancy', () => {
  it('reads the API shape and nulls non-numbers', () => {
    const r = parseOccupancy({ occupancy: { asOf: '2026-12-18', byShelter: { '001': { capacity: 50, dayCount: 'x', nightCount: 20 }, '002': null } } });
    expect(r).toEqual({ asOf: '2026-12-18', byShelter: { '001': { capacity: 50, dayCount: null, nightCount: 20 }, '002': null } });
  });
  it('returns null for missing, empty or malformed replies', () => {
    expect(parseOccupancy(null)).toBeNull();
    expect(parseOccupancy({})).toBeNull();
    expect(parseOccupancy({ occupancy: { byShelter: {} } })).toBeNull();
    expect(parseOccupancy({ occupancy: { reporting: 3, total: 9 } })).toBeNull();
  });
});

describe('area fallback', () => {
  it('every area is inside Delhi and has both names', () => {
    for (const a of AREAS) {
      expect(a.lat).toBeGreaterThan(28.4); expect(a.lat).toBeLessThan(28.9);
      expect(a.lon).toBeGreaterThan(76.8); expect(a.lon).toBeLessThan(77.4);
      expect(a.hi).toMatch(/[\u0900-\u097F]/); expect(a.en.length).toBeGreaterThan(2);
    }
    expect(new Set(AREAS.map((a) => a.id)).size).toBe(AREAS.length);
  });
});

describe('pickNearby on the real files', () => {
  const lists = { hospitals: file('hospitals').items, police: file('police-stations').items, shelters: file('shelters') };
  it('gives hospitals, police and shelters for every area, shelters without counts are "unknown" not "space"', () => {
    for (const a of AREAS) {
      const r = pickNearby({ lat: a.lat, lon: a.lon }, lists, null);
      expect(r.hospitals.length, a.id).toBeGreaterThan(0);
      expect(r.police.length, a.id).toBeGreaterThan(0);
      expect(r.shelters.length, a.id).toBeGreaterThan(0);
      expect(r.shelters.every((s) => s.status === 'unknown')).toBe(true);
      for (const h of r.hospitals) expect(h.place.kind).toBe('hospital');
    }
  });
  it('with counts, a shelter that has beds is marked space with an estimate', () => {
    const a = AREAS[0]!;
    const base = pickNearby({ lat: a.lat, lon: a.lon }, lists, null).shelters[0]!.place;
    const code = base.id.replace(/^S/, '');
    const r = pickNearby({ lat: a.lat, lon: a.lon }, lists, { asOf: '2026-12-18', byShelter: { [code]: { capacity: 100, dayCount: 10, nightCount: 40 } } });
    expect(r.shelters[0]!.status).toBe('space');
    expect(r.shelters[0]!.place.freeBeds).toBe(60);
  });
});

describe('number status in the sheet', () => {
  it('official numbers have no label; unverified landlines and unknown numbers do', () => {
    expect(numberStatus('112')).toBe('official');
    expect(numberStatus('14461')).toBe('official');
    expect(numberStatus('011-23378789')).toBe('unverified');
    expect(numberStatus('999')).toBe('unverified');
  });
});

describe('Hindi nearby2 wording', () => {
  it('says किमी, not km, and uses the app-wide spelling without nuqta on ख/क/ग', () => {
    expect(hi['nearby2.km']).toBe('{n} किमी');
    expect(hi['nearby2.sms_body']).toContain('किमी');
    const all = Object.values(hi).join(' ').replace(/\{\w+\}/g, '');
    expect(all).not.toMatch(/\bkm\b/);
    expect(all).not.toMatch(/[कखग]़/);
  });
});
