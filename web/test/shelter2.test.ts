import { describe, expect, it } from 'vitest';
import sheltersJson from '../../data/shelters.json';
import { AREAS } from '../src/components/NearbyHelp';
import { s2 } from '../src/components/ShelterPicker';
import {
  DISTRICT_HI, HOLD_EVERY_MS, HOLD_FIRST_MS, KEY_LAST, PRESETS, cleanCounts, holdStep, itemsPhrase, matchArea, maxFor, pushRecent,
  readLast, readRecent, searchShelters, skeleton, stepValue, totalOf, writeLast,
} from '../src/components/shelterLogic';
import { ITEM_META, isItemType } from '../src/items';
import hi from '../src/i18n/shelter2.hi.json';
import en from '../src/i18n/shelter2.en.json';

const shelters = (sheltersJson as { id: string; name: string; district: string; lat: number | null; lon: number | null; locationKnown: boolean }[]).filter((s) => s.locationKnown);
const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const names = (q: string) => searchShelters(shelters, q, AREAS).map((h) => h.option.name);

describe('transliteration skeleton', () => {
  it('meets Hindi and English spellings', () => {
    expect(skeleton('Kabool')).toBe(skeleton('काबुल'));
    expect(skeleton('Shahdara')).toBe(skeleton('शाहदरा'));
    expect(skeleton('Chandni')).toBe(skeleton('चाँदनी'));
    expect(skeleton('Sarai')).toBe(skeleton('सराय'));
    expect(skeleton('Kashmere')).toBe(skeleton('कश्मीरे'));
  });
  it('keeps different words apart', () => {
    expect(skeleton('Rohini')).not.toBe(skeleton('Rajouri'));
  });
});

describe('searchShelters', () => {
  it('finds by English name, district and id, in any case', () => {
    expect(names('katra maula')).toContain('Katra Maula Bux Roshanara Road');
    expect(names('KABOOL')).toContain('Kabool Nagar Shahdra');
    expect(searchShelters(shelters, 'S002').map((h) => h.option.id)).toContain('S002');
    expect(names('shahdara').length).toBeGreaterThan(0);
  });
  it('finds English names from a Hindi query by prefix', () => {
    expect(names('काबुल')).toContain('Kabool Nagar Shahdra');
    expect(names('सराय').length).toBeGreaterThan(0);
  });
  it('finds by Hindi district name', () => {
    const north = searchShelters(shelters, 'उत्तर पूर्व', AREAS).map((h) => h.option);
    expect(north.length).toBeGreaterThan(0);
    expect(north.every((o) => o.district === 'North East')).toBe(true);
  });
  it('has a Hindi name for every district in the data', () => {
    for (const d of new Set(shelters.map((s) => s.district).filter(Boolean))) expect(DISTRICT_HI[d], d).toBeTruthy();
  });
  it('finds by neighbourhood, nearest first', () => {
    const hits = searchShelters(shelters, 'कश्मीरी गेट', AREAS);
    expect(hits[0]?.km).toBeDefined();
    const km = hits.filter((h) => h.km !== undefined).map((h) => h.km as number);
    expect(km).toEqual([...km].sort((a, b) => a - b));
    expect(matchArea('kashmere', AREAS)?.id).toBe('kashmere');
  });
  it('empty query returns all, nonsense returns none', () => {
    expect(searchShelters(shelters, '', AREAS)).toHaveLength(shelters.length);
    expect(searchShelters(shelters, 'zzzzqqq', AREAS)).toHaveLength(0);
  });
});

describe('presets and counts', () => {
  it('every preset uses real catalogue ids within the per-claim limit', () => {
    for (const p of PRESETS) {
      for (const [k, n] of Object.entries(p.counts)) {
        expect(isItemType(k), k).toBe(true);
        expect(n).toBeGreaterThan(0);
        if (isItemType(k)) expect(n).toBeLessThanOrEqual(maxFor(k));
      }
    }
  });
  it('builds the plain read-back text from the catalogue names', () => {
    expect(itemsPhrase('hi', { blanket: 30 })).toBe(`30 ${ITEM_META.blanket.hi}`);
    expect(itemsPhrase('hi', { jacket_child: 8, blanket: 30 })).toBe(`30 ${ITEM_META.blanket.hi}, 8 ${ITEM_META.jacket_child.hi}`);
    expect(itemsPhrase('en', { blanket: 1, socks: 0 })).toBe('1 Blanket');
    expect(s2('hi', 's2.asked')).toBe('आपने मांगा:');
  });
  it('cleanCounts drops zeros and clamps to the limit', () => {
    expect(cleanCounts({ blanket: 0, socks: 3 })).toEqual({ socks: 3 });
    expect(cleanCounts({ blanket: 9999 })).toEqual({ blanket: maxFor('blanket') });
    expect(totalOf({ blanket: 2, cap: 3 })).toBe(5);
  });
});

describe('remembered on this phone', () => {
  it('keeps the last three shelters, newest first, no duplicates', () => {
    const s = memory();
    pushRecent('S001', s); pushRecent('S002', s); pushRecent('S003', s); pushRecent('S001', s); pushRecent('S004', s);
    expect(readRecent(s)).toEqual(['S004', 'S001', 'S003']);
  });
  it('round-trips the last need and stores counts only', () => {
    const s = memory();
    writeLast({ shelterId: 'S002', at: '2026-12-19T20:00:00.000Z', counts: { blanket: 30, cap: 0 }, people: 40, flags: { womenChildren: true, elderly: false, wetNight: false }, state: 'queued' }, s);
    const raw = s.getItem(KEY_LAST) ?? '';
    expect(Object.keys(JSON.parse(raw)).sort()).toEqual(['at', 'counts', 'flags', 'people', 'shelterId', 'state']);
    expect(readLast(s)).toMatchObject({ shelterId: 'S002', counts: { blanket: 30 }, people: 40, state: 'queued' });
  });
  it('ignores a corrupt entry', () => {
    const s = memory();
    s.setItem(KEY_LAST, '{nope');
    expect(readLast(s)).toBeNull();
    s.setItem(KEY_LAST, JSON.stringify({ shelterId: 5 }));
    expect(readLast(s)).toBeNull();
  });
});

describe('press and hold', () => {
  it('accelerates the longer you hold, and clamps', () => {
    expect(holdStep(0)).toBe(1);
    expect(holdStep(1999)).toBe(1);
    expect(holdStep(2000)).toBe(5);
    expect(holdStep(4000)).toBe(10);
    expect(HOLD_FIRST_MS).toBeGreaterThan(HOLD_EVERY_MS);
    expect(stepValue(48, 1, 10, 0, 50)).toBe(50);
    expect(stepValue(3, -1, 10, 0, 50)).toBe(0);
  });
});

describe('strings', () => {
  it('Hindi and English have the same keys, and the helpline is 14461', () => {
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());
    expect(hi['s2.call']).toContain('14461');
    expect(en['s2.call']).toContain('14461');
  });
  it('fills placeholders', () => {
    expect(s2('en', 's2.sending', { n: 4 })).toBe('Sending… 4');
  });
});
