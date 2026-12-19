// Pure logic for the coordinator board's "what do I do next" strip, filters, sortable gap table and the
// WhatsApp status text. No React, no I/O, no model: a score from core/src/rank.ts, a clock and counts.
// Counts only: nothing here reads or returns a person's name, phone number or address.
import { ITEM_ORDER, type BoardNeed, type BoardView, type Claim, type Stock } from '../types';
import { nightKey, unitsOf, type GapRow } from './board';
import { b2, type L2 } from './board2';

/** A collection point counts as low on an item when it holds fewer than the open need for it and no more than this. */
export const LOW_STOCK_UNITS = 10;
/** A held claim is "about to expire" with this many minutes or fewer left (same as the Claims-about-to-expire tile). */
export const EXPIRING_MINS = 10;

type Item = (typeof ITEM_ORDER)[number];

export type NextAction =
  | { kind: 'expiring'; key: string; count: number; minutes: number; target: string }
  | { kind: 'need'; key: string; needId: string; spotId: string; score: number; units: number; target: string }
  | { kind: 'lowstock'; key: string; pointId: string; item: Item; have: number; want: number; more: number; target: string }
  | { kind: 'silent'; key: string; needId: string; spotId: string; count: number; target: string };

const openUnits = (n: BoardNeed) => (n.status === 'open' ? unitsOf(n.remaining) : 0);

/** Minutes left on a held claim, rounded up, never below 1 while it is still live. */
function minsLeft(c: Claim, now: number): number {
  return Math.max(1, Math.ceil((Date.parse(c.expiresAt) - now) / 60_000));
}

export function expiringClaims(claims: Claim[], now: number, mins = EXPIRING_MINS): Claim[] {
  return claims
    .filter((c) => c.status === 'held' && Date.parse(c.expiresAt) - now > 0 && Date.parse(c.expiresAt) - now <= mins * 60_000)
    .sort((a, b) => Date.parse(a.expiresAt) - Date.parse(b.expiresAt) || a.id.localeCompare(b.id));
}

/** Open needs whose last update (or creation) is not from tonight. A shelter we have heard nothing from. */
export function silentNeeds(needs: BoardNeed[], now: number): BoardNeed[] {
  const tonight = nightKey(new Date(now));
  return needs
    .filter((n) => {
      if (openUnits(n) <= 0) return false;
      const at = Date.parse(n.updatedAt ?? n.createdAt);
      return !Number.isFinite(at) || nightKey(new Date(at)) !== tonight;
    })
    .sort((a, b) => Date.parse(a.updatedAt ?? a.createdAt) - Date.parse(b.updatedAt ?? b.createdAt) || a.id.localeCompare(b.id));
}

/** Items that someone is waiting for and a collection point is nearly out of. Worst shortfall first. */
export function lowStock(needs: BoardNeed[], stock: Stock[], limit = LOW_STOCK_UNITS): { pointId: string; item: Item; have: number; want: number }[] {
  const want = new Map<Item, number>();
  for (const n of needs) {
    if (n.status !== 'open') continue;
    for (const k of ITEM_ORDER) want.set(k, (want.get(k) ?? 0) + Math.max(0, n.remaining[k] ?? 0));
  }
  const out: { pointId: string; item: Item; have: number; want: number }[] = [];
  for (const s of stock) {
    for (const k of ITEM_ORDER) {
      const have = s.available[k];
      const w = want.get(k) ?? 0;
      if (have === undefined || w <= 0) continue;
      if (have < w && have <= limit) out.push({ pointId: s.pointId, item: k, have, want: w });
    }
  }
  return out.sort((a, b) => b.want - b.have - (a.want - a.have) || a.have - b.have || a.pointId.localeCompare(b.pointId) || ITEM_ORDER.indexOf(a.item) - ITEM_ORDER.indexOf(b.item));
}

/**
 * Up to four actions, most urgent first: claims about to lapse, the highest-priority unmet need, a collection point
 * running dry, a shelter we have not heard from. `score` is core's priority(); the caller passes it so this stays pure.
 */
export function nextActions(a: {
  needs: BoardNeed[]; claims: Claim[]; stock: Stock[]; now: number; score: (n: BoardNeed) => number;
}): NextAction[] {
  const out: NextAction[] = [];
  const exp = expiringClaims(a.claims, a.now);
  if (exp.length > 0) out.push({ kind: 'expiring', key: 'expiring', count: exp.length, minutes: minsLeft(exp[0]!, a.now), target: `claim-${exp[0]!.id}` });

  const ranked = a.needs
    .filter((n) => openUnits(n) > 0)
    .map((n) => ({ n, score: a.score(n), units: openUnits(n) }))
    .sort((x, y) => y.score - x.score || y.units - x.units || x.n.id.localeCompare(y.n.id));
  const top = ranked[0];
  if (top) out.push({ kind: 'need', key: `need-${top.n.id}`, needId: top.n.id, spotId: top.n.shelterId, score: top.score, units: top.units, target: `need-${top.n.id}` });

  const low = lowStock(a.needs, a.stock);
  if (low[0]) {
    const pts = new Set(low.map((l) => l.pointId));
    out.push({ kind: 'lowstock', key: `low-${low[0].pointId}-${low[0].item}`, ...low[0], more: pts.size - 1, target: `stock-${low[0].pointId}` });
  }

  const quiet = silentNeeds(a.needs, a.now);
  if (quiet[0]) out.push({ kind: 'silent', key: `silent-${quiet[0].id}`, needId: quiet[0].id, spotId: quiet[0].shelterId, count: quiet.length, target: `need-${quiet[0].id}` });
  return out;
}

/* ---------- filters ---------- */

export interface BoardFilter { district: string; item: string }
export const NO_FILTER: BoardFilter = { district: '', item: '' };
export const isFiltered = (f: BoardFilter) => f.district !== '' || f.item !== '';

export function districtOptions(a: {
  needs: BoardNeed[]; stock: Stock[]; districtOfSpot: (id: string) => string; districtOfPoint: (id: string) => string;
}): string[] {
  const set = new Set<string>();
  for (const n of a.needs) set.add(a.districtOfSpot(n.shelterId));
  for (const s of a.stock) set.add(a.districtOfPoint(s.pointId));
  set.delete('');
  return [...set].sort((x, y) => x.localeCompare(y));
}

/**
 * Narrow a board to one district and/or one item. With an item chosen, an open need that does not ask for it is dropped
 * and the other items are zeroed, so every count downstream (cards, unmet, gap table) is about that item only.
 */
export function filterBoard(
  data: Pick<BoardView, 'needs' | 'stock' | 'activeClaims'>,
  f: BoardFilter,
  d: { districtOfSpot: (id: string) => string; districtOfPoint: (id: string) => string },
): Pick<BoardView, 'needs' | 'stock' | 'activeClaims'> {
  if (!isFiltered(f)) return data;
  const inDistrict = (spotId: string) => !f.district || d.districtOfSpot(spotId) === f.district;
  const needs: BoardNeed[] = [];
  for (const n of data.needs) {
    if (!inDistrict(n.shelterId)) continue;
    if (f.item && n.status === 'open') {
      const left = n.remaining[f.item as Item] ?? 0;
      if (left <= 0) continue;
      needs.push({ ...n, remaining: { [f.item]: left } });
    } else needs.push(n);
  }
  const keep = new Set(data.needs.filter((n) => inDistrict(n.shelterId)).map((n) => n.id));
  const stock = data.stock
    .filter((s) => !f.district || d.districtOfPoint(s.pointId) === f.district)
    .map((s) => (f.item ? { ...s, available: s.available[f.item as Item] === undefined ? {} : { [f.item]: s.available[f.item as Item] } } : s));
  const activeClaims = data.activeClaims.filter((c) => keep.has(c.needId) && (!f.item || c.item === f.item));
  return { needs, stock, activeClaims };
}

/* ---------- sortable gap table ---------- */

export type GapKey = 'district' | 'unmet' | 'stock' | 'gap' | 'shelters' | 'claims';
export type SortDir = 'asc' | 'desc';
export const GAP_KEYS: GapKey[] = ['district', 'unmet', 'stock', 'gap', 'shelters', 'claims'];

export function sortGaps(rows: GapRow[], key: GapKey, dir: SortDir): GapRow[] {
  const m = dir === 'asc' ? 1 : -1;
  return rows.slice().sort((x, y) => {
    const c = key === 'district' ? x.district.localeCompare(y.district) : x[key] - y[key];
    return c * m || x.district.localeCompare(y.district);
  });
}

/** Clicking a header: the same column flips direction, a new one starts large-first (district: A to Z). */
export function nextSort(cur: { key: GapKey; dir: SortDir }, key: GapKey): { key: GapKey; dir: SortDir } {
  if (cur.key === key) return { key, dir: cur.dir === 'asc' ? 'desc' : 'asc' };
  return { key, dir: key === 'district' ? 'asc' : 'desc' };
}

/** The value for the aria-sort attribute on a column header. */
export const ariaSort = (cur: { key: GapKey; dir: SortDir }, key: GapKey): 'ascending' | 'descending' | 'none' =>
  cur.key !== key ? 'none' : cur.dir === 'asc' ? 'ascending' : 'descending';

/* ---------- the WhatsApp status text ---------- */

/**
 * One language's message. Counts and district names only (a district is a public area, not a place anyone sleeps):
 * no shelter or street-spot names, no times or places for a distribution, no people. Research 06 item 11.
 */
export function buildShareText(a: {
  lang: L2; needs: BoardNeed[]; stock: Stock[]; claims: Claim[]; gaps: GapRow[]; now: number; demo: boolean;
  time: string; date: string;
}): string {
  const open = a.needs.filter((n) => openUnits(n) > 0).length;
  const short = a.needs.reduce((s, n) => s + openUnits(n), 0);
  const stock = a.stock.reduce((s, x) => s + unitsOf(x.available), 0);
  const way = a.claims.filter((c) => c.status === 'held' || c.status === 'picked').length;
  const exp = expiringClaims(a.claims, a.now).length;
  const lines = [b2(a.lang, 'b2.msg_head', { time: a.time, date: a.date })];
  if (a.demo) lines.push(b2(a.lang, 'b2.msg_demo'));
  lines.push(
    b2(a.lang, 'b2.msg_open', { n: open }),
    b2(a.lang, 'b2.msg_short', { n: short }),
    b2(a.lang, 'b2.msg_way', { n: way }),
    b2(a.lang, 'b2.msg_stock', { n: stock }),
  );
  if (exp > 0) lines.push(b2(a.lang, 'b2.msg_expiring', { n: exp }));
  const worst = a.gaps.filter((g) => g.gap > 0 && g.district !== 'unknown' && g.district !== '').slice(0, 3);
  if (worst.length > 0) {
    lines.push(b2(a.lang, 'b2.msg_gaps'));
    for (const g of worst) lines.push(b2(a.lang, 'b2.msg_gap_line', { district: g.district, gap: g.gap }));
  }
  lines.push(b2(a.lang, 'b2.msg_counts_only'));
  return lines.join('\n');
}
