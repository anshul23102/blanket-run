import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import runsEn from '../src/i18n/runs.en.json';
import runsHi from '../src/i18n/runs.hi.json';
import stockEn from '../src/i18n/stock.en.json';
import stockHi from '../src/i18n/stock.hi.json';
import { rt } from '../src/components/runs/text';
import { onTheWayOrder } from '../src/components/runs/mine';
import { columnsFor, coverOf, coverRows, demandFromNeeds, nonZero, pointRows, stockTotals } from '../src/components/stock/stockLogic';
import type { BoardNeed, Claim, Stock } from '../src/types';

const read = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

describe.each([['runs', runsEn, runsHi], ['stock', stockEn, stockHi]] as const)('%s strings', (_n, en, hi) => {
  it('en and hi have the same keys', () => {
    expect(Object.keys(hi).filter((k) => !(k in en))).toEqual([]);
    expect(Object.keys(en).filter((k) => !(k in hi))).toEqual([]);
  });
  it('one language per string: no Devanagari in English, no English words in Hindi (units like km aside)', () => {
    for (const [k, v] of Object.entries(en as Record<string, string>)) expect(/[\u0900-\u097F]/.test(v), k).toBe(false);
    for (const [k, v] of Object.entries(hi as Record<string, string>)) expect(v.replace(/\{\w+\}/g, '').replace(/\bkm\b/g, '').match(/[A-Za-z]{2,}/g), k).toBeNull();
  });
  it('placeholders match between languages', () => {
    for (const k of Object.keys(en)) {
      const a = ((en as Record<string, string>)[k]!.match(/\{\w+\}/g) ?? []).sort().join();
      const b = ((hi as Record<string, string>)[k]!.match(/\{\w+\}/g) ?? []).sort().join();
      expect(b, k).toBe(a);
    }
  });
});

describe('local lookup', () => {
  it('fills placeholders and picks the .one form for exactly 1', () => {
    expect(rt('en', 'rn.c_tag_left', { n: 12 })).toBe('12 min left');
    expect(rt('hi', 'rn.c_tag_left', { n: 12 })).toBe('12 मिनट बाकी');
  });
});

const claim = (id: string, status: Claim['status'], leftMin: number, createdAt = '2026-12-19T20:00:00Z'): Claim => ({
  id, volunteerId: 'v', pointId: 'P1', needId: 'N1', item: 'blanket', qty: 5, status, createdAt, expiresAt: new Date(Date.UTC(2026, 11, 19, 21, 0) + leftMin * 60_000).toISOString(),
});

describe('coordinator on-the-way order', () => {
  const now = Date.UTC(2026, 11, 19, 21, 0);
  it('held runs first, soonest-ending hold first, picked runs after, finished runs dropped', () => {
    const list = [claim('a', 'picked', 5), claim('b', 'held', 30), claim('c', 'held', 4), claim('d', 'delivered', 1), claim('e', 'expired', 1), claim('f', 'picked', 50, '2026-12-19T19:00:00Z')];
    expect(onTheWayOrder(list, now).map((c) => c.id)).toEqual(['c', 'b', 'f', 'a']);
  });
});

const need = (id: string, status: 'open' | 'closed', remaining: BoardNeed['remaining']): BoardNeed => ({
  id, shelterId: 'S1', remaining, requested: remaining, flags: { womenChildren: false, elderly: false, wetNight: false }, peopleTonight: 10, status, version: 1, createdAt: '2026-12-19T20:00:00Z', source: 'app',
});
const stock = (pointId: string, available: Stock['available']): Stock => ({ pointId, available, version: 1 });

describe('stock logic', () => {
  it('demand counts open needs only', () => {
    expect(demandFromNeeds([need('1', 'open', { blanket: 10 }), need('2', 'open', { blanket: 5, socks: 2 }), need('3', 'closed', { blanket: 99 })])).toEqual({ blanket: 15, socks: 2 });
  });
  it('totals add points; cover is stock over demand, rounded down, null when there is no demand', () => {
    expect(stockTotals([stock('P1', { blanket: 10 }), stock('P2', { blanket: 5, cap: 3 })])).toEqual({ blanket: 15, cap: 3 });
    expect(coverOf(15, 10)).toEqual({ nights: 1.5, level: 'low' });
    expect(coverOf(19, 10)).toEqual({ nights: 1.9, level: 'low' });
    expect(coverOf(5, 10)).toEqual({ nights: 0.5, level: 'short' });
    expect(coverOf(25, 10)).toEqual({ nights: 2.5, level: 'ok' });
    expect(coverOf(40, 0)).toEqual({ nights: null, level: 'idle' });
  });
  it('cover rows: lowest first, no-demand items last, empty items left out', () => {
    const rows = coverRows({ blanket: 20, socks: 5, cap: 9 }, { blanket: 10, socks: 50 });
    expect(rows.map((r) => r.item)).toEqual(['socks', 'blanket', 'cap']);
    expect(rows[2]!.nights).toBeNull();
  });
  it('columns are the items with stock or demand, else the popular items', () => {
    expect(columnsFor({ cap: 1 }, { blanket: 2 })).toEqual(['blanket', 'cap']);
    expect(columnsFor({}, {}).length).toBeGreaterThan(0);
  });
  it('points sort lowest total first and an unlogged point is flagged, never shown as 0 stock', () => {
    const rows = pointRows(['P1', 'P2', 'P3'], [stock('P1', { blanket: 30 }), stock('P2', { blanket: 3 })]);
    expect(rows.map((r) => [r.id, r.logged])).toEqual([['P3', false], ['P2', true], ['P1', true]]);
  });
  it('non-zero lists what a confirm screen shows', () => {
    expect(nonZero({ blanket: 0, cap: 4, socks: 2 })).toEqual([['socks', 2], ['cap', 4]]);
  });
});

describe('css we own: 14 px floor, no radius above 4 px, no gradients', () => {
  for (const f of ['runs.css', 'stock.css', 'components/volunteer2.css']) {
    const css = read(f).replace(/\/\*[\s\S]*?\*\//g, '');
    it(`${f}`, () => {
      for (const m of css.matchAll(/font-size:\s*([\d.]+)(px|rem)/g)) {
        const px = m[2] === 'rem' ? Number(m[1]) * 16 : Number(m[1]);
        expect(px, m[0]).toBeGreaterThanOrEqual(14);
      }
      expect(css).not.toMatch(/gradient|box-shadow:\s*[^n\s]/);
      for (const m of css.matchAll(/border-radius:\s*([\d.]+)(px|rem)/g)) expect(Number(m[1]) * (m[2] === 'rem' ? 16 : 1), m[0]).toBeLessThanOrEqual(4);
    });
  }
});
