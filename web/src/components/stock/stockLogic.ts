// Pure logic for the stock page: no React, no I/O, so it is easy to test.
// Rule used everywhere: a number we do not have is null and is shown as "unknown", never as 0.
import { ITEM_ORDER, type BoardNeed, type Counts, type ItemType, type Stock } from '../../types';
import { POPULAR_ITEMS } from '../../items';

const n0 = (v: number | undefined): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : 0);

/** What open requests still ask for tonight, per item. Closed needs and needs flagged for review are left out of the cover figure only if closed. */
export function demandFromNeeds(needs: BoardNeed[]): Counts {
  const out: Counts = {};
  for (const need of needs) {
    if (need.status !== 'open') continue;
    for (const k of ITEM_ORDER) {
      const q = n0(need.remaining[k]);
      if (q > 0) out[k] = (out[k] ?? 0) + q;
    }
  }
  return out;
}

/** All points added together, per item. */
export function stockTotals(stock: Stock[]): Counts {
  const out: Counts = {};
  for (const s of stock) for (const k of ITEM_ORDER) {
    const q = n0(s.available[k]);
    if (q > 0) out[k] = (out[k] ?? 0) + q;
  }
  return out;
}

export type CoverLevel = 'short' | 'low' | 'ok' | 'idle';
export interface Cover { item: ItemType; stock: number; demand: number; nights: number | null; level: CoverLevel }

/** Stock divided by tonight's open demand. No demand means no figure (idle), never infinity or 0. One decimal, rounded down so "1.0" never hides a shortfall. */
export function coverOf(stock: number, demand: number): { nights: number | null; level: CoverLevel } {
  if (demand <= 0) return { nights: null, level: 'idle' };
  const nights = Math.floor((stock / demand) * 10) / 10;
  return { nights, level: nights < 1 ? 'short' : nights < 2 ? 'low' : 'ok' };
}

/** Items that have stock or an open request, lowest cover first, no-demand items last. */
export function coverRows(stock: Counts, demand: Counts): Cover[] {
  return ITEM_ORDER
    .filter((k) => n0(stock[k]) > 0 || n0(demand[k]) > 0)
    .map((item) => ({ item, stock: n0(stock[item]), demand: n0(demand[item]), ...coverOf(n0(stock[item]), n0(demand[item])) }))
    .sort((a, b) => (a.nights ?? Infinity) - (b.nights ?? Infinity) || ITEM_ORDER.indexOf(a.item) - ITEM_ORDER.indexOf(b.item));
}

/** Table columns: items with stock or an open request, in catalogue order; the popular items when there is nothing at all. */
export function columnsFor(stock: Counts, demand: Counts): ItemType[] {
  const cols = ITEM_ORDER.filter((k) => n0(stock[k]) > 0 || n0(demand[k]) > 0);
  return cols.length > 0 ? cols : [...POPULAR_ITEMS];
}

export interface PointRow { id: string; counts: Counts; total: number; logged: boolean }

/** One row per collection point, lowest total first; a point with no stock record has `logged: false` and sorts first. */
export function pointRows(pointIds: string[], stock: Stock[]): PointRow[] {
  return pointIds
    .map((id): PointRow => {
      const s = stock.find((x) => x.pointId === id);
      const counts = s?.available ?? {};
      return { id, counts, total: ITEM_ORDER.reduce((sum, k) => sum + n0(counts[k]), 0), logged: !!s };
    })
    .sort((a, b) => a.total - b.total || a.id.localeCompare(b.id, 'en', { numeric: true }));
}

/** Counts with zero and missing entries removed (what a confirm screen lists). */
export function nonZero(c: Counts): [ItemType, number][] {
  return ITEM_ORDER.filter((k) => n0(c[k]) > 0).map((k) => [k, n0(c[k])]);
}
export const totalOf = (c: Counts): number => ITEM_ORDER.reduce((s, k) => s + n0(c[k]), 0);
