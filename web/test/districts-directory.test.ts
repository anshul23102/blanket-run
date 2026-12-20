import { describe, expect, it } from 'vitest';
import { SHELTERS } from '../src/data';
import {
  ASSIGNMENT, GROUND, LEGACY, districtRows, filterShelters, groundRows, headCount, legacyOf, NO_FILTER, pressureOf, sheltersOfGround, sheltersOfLegacy, summarise,
} from '../src/components/districts/model';
import {
  ENTRIES, countsByStatus, filterEntries, matchesDistrict, NO_DIR_FILTER, rankedEntries, telHref, waHref, visibleEntries,
} from '../src/components/directory/model';
import dEn from '../src/i18n/districts.en.json';
import dHi from '../src/i18n/districts.hi.json';
import rEn from '../src/i18n/directory.en.json';
import rHi from '../src/i18n/directory.hi.json';

describe('districts model', () => {
  it('lists all 383 shelters under the DUSIB labels, none lost', () => {
    expect(SHELTERS).toHaveLength(383);
    const total = LEGACY.reduce((n, l) => n + sheltersOfLegacy(l.id).length, 0);
    expect(total).toBe(383);
    expect(districtRows('size').reduce((n, r) => n + r.summary.total, 0)).toBe(383);
  });
  it('places only shelters with coordinates in the 13 districts', () => {
    expect(GROUND).toHaveLength(13);
    expect(Object.keys(ASSIGNMENT)).toHaveLength(183);
    const placed = groundRows().reduce((n, r) => n + r.summary.total, 0);
    expect(placed).toBe(183);
    for (const g of GROUND) for (const s of sheltersOfGround(g.id)) expect(s.locationKnown).toBe(true);
  });
  it('not reported is not empty', () => {
    const s = SHELTERS.find((x) => !headCount(x.id))!;
    expect(headCount(s.id)).toBeNull();
    expect(pressureOf(null, 100)).toBe('none');
    const sum = summarise(SHELTERS);
    expect(sum.reported).toBe(292);
    expect(sum.reported + SHELTERS.filter((x) => !headCount(x.id)).length).toBe(383);
    expect(legacyOf(s).id).toBeTruthy();
  });
  it('pressure thresholds', () => {
    expect(pressureOf(101, 100)).toBe('over');
    expect(pressureOf(90, 100)).toBe('nearly');
    expect(pressureOf(40, 100)).toBe('room');
  });
  it('filters by kind, reported and Hindi search', () => {
    const tents = filterShelters(SHELTERS, { ...NO_FILTER, kind: 'tent' });
    expect(tents.length).toBe(173);
    const unrep = filterShelters(SHELTERS, { ...NO_FILTER, reported: 'no' });
    expect(unrep.length).toBe(91);
    expect(filterShelters(SHELTERS, { ...NO_FILTER, q: 'aiims' }).length).toBeGreaterThan(0);
    expect(filterShelters(SHELTERS, { ...NO_FILTER, district: 'east' }).every((s) => s.district === 'East')).toBe(true);
  });
  it('blurred hotspots carry no name', () => {
    for (const g of GROUND) for (const h of g.hotspots) if (h.blur) expect(h.nameEn).toBeUndefined();
  });
});

describe('directory model', () => {
  it('shows the 12 ranked entries first, in order', () => {
    const r = rankedEntries();
    expect(r).toHaveLength(12);
    expect(r.slice(0, 3).map((e) => e.id)).toEqual(['erss-112', 'cats-102', 'dusib-14461']);
    expect(r.every((e) => !e.hidden)).toBe(true);
  });
  it('hides unverified entries by default and shows them behind the toggle', () => {
    const off = filterEntries(ENTRIES, NO_DIR_FILTER);
    const on = filterEntries(ENTRIES, { ...NO_DIR_FILTER, showHidden: true });
    expect(on.length).toBe(48);
    expect(off.length).toBe(33);
    expect(off.some((e) => e.id === 'police-100')).toBe(false);
    expect(countsByStatus(visibleEntries(false))).toEqual({ verified: 17, secondary: 16, unverified: 0 });
  });
  it('conflict: ambulance shows 102 only', () => {
    expect(ENTRIES.find((e) => e.id === 'cats-102')!.phones).toEqual(['102']);
    expect(filterEntries(ENTRIES, NO_DIR_FILTER).some((e) => e.phones.includes('1099') || e.phones.includes('108'))).toBe(false);
  });
  it('search and district filters', () => {
    expect(filterEntries(ENTRIES, { ...NO_DIR_FILTER, q: '181' }).some((e) => e.id === 'women-181')).toBe(true);
    expect(filterEntries(ENTRIES, { ...NO_DIR_FILTER, category: 'food' }).every((e) => e.category === 'food')).toBe(true);
    const bangla = ENTRIES.find((e) => e.id === 'langar-bangla-sahib')!;
    expect(matchesDistrict(bangla, 'east')).toBe(false);
    expect(matchesDistrict(bangla, 'central')).toBe(true);
    expect(matchesDistrict(ENTRIES[0]!, 'east')).toBe(true);
  });
  it('links are tel: and wa.me only; no stored person numbers', () => {
    expect(telHref('1-800-891-4416')).toBe('tel:18008914416');
    expect(waHref('919871013284')).toBe('https://wa.me/919871013284');
    for (const e of ENTRIES) if (e.whatsapp) expect(['dusib-14461', 'dcw']).toContain(e.id);
    expect(ENTRIES.find((e) => e.id === 'djb')!.whatsapp).toBeNull();
  });
});

describe('dictionaries', () => {
  for (const [name, en, hi] of [['districts', dEn, dHi], ['directory', rEn, rHi]] as const) {
    it(`${name}: same keys, no Devanagari in en, Latin digits in hi`, () => {
      expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());
      expect(Object.values(en).filter((v) => /[\u0900-\u097F]/.test(v))).toEqual([]);
      expect(Object.values(hi).filter((v) => /[\u0966-\u096F]/.test(v))).toEqual([]);
    });
  }
  it('every entry has a service line', () => {
    for (const e of ENTRIES) expect(rEn[`sv.${e.id}` as keyof typeof rEn], e.id).toBeTruthy();
  });
});
