// Pure logic for the Needs page: why a need ranks where it does, the filter tabs, the district list and the nearest stock.
// No React, no I/O. Counts only: nothing here reads or returns a person's name, phone number or address.
import {
  COLD_POINTS, ELDERLY_POINTS, UNMET_POINTS_MAX, UNMET_POINTS_PER_ITEM, WET_POINTS, WOMEN_CHILDREN_POINTS, haversineKm, priority,
} from '@br/core';
import type { ColdNight, Shelter } from '@br/core';
import { ITEM_ORDER, type BoardNeed, type BoardView, type Stock } from '../types';
import { unitsOf } from './board';
import { filterBoard, NO_FILTER, type BoardFilter } from './board-next';

type Item = (typeof ITEM_ORDER)[number];

/** Women, children and family shelters count as "women and children present" in core's priority(). */
const WC_PURPOSE: ReadonlySet<Shelter['purpose']> = new Set(['women', 'children', 'family']);

export type PartKey = 'cold' | 'unmet' | 'women' | 'elderly' | 'wet';
export interface PriorityPart { key: PartKey; points: number; max: number; on: boolean }
export interface Breakdown { total: number; parts: PriorityPart[] }

const one = (n: number) => Math.round(n * 10) / 10;

/**
 * The five parts of core's priority(), in the same order and with the same constants, so the page can show where the
 * score comes from. `total` is always exactly what priority() returns (tested). A closed need scores 0.
 */
export function priorityBreakdown(need: BoardNeed, shelter: Shelter, night: ColdNight): Breakdown {
  if (need.status !== 'open') {
    return { total: 0, parts: (['cold', 'unmet', 'women', 'elderly', 'wet'] as PartKey[]).map((key) => ({ key, points: 0, max: maxOf(key), on: false })) };
  }
  const missing = unitsOf(need.remaining);
  const women = !!need.flags.womenChildren || WC_PURPOSE.has(shelter.purpose);
  const wet = !!need.flags.wetNight || night.wet;
  const parts: PriorityPart[] = [
    { key: 'cold', points: COLD_POINTS[night.level], max: maxOf('cold'), on: true },
    { key: 'unmet', points: one(Math.min(UNMET_POINTS_MAX, missing * UNMET_POINTS_PER_ITEM)), max: maxOf('unmet'), on: missing > 0 },
    { key: 'women', points: women ? WOMEN_CHILDREN_POINTS : 0, max: maxOf('women'), on: women },
    { key: 'elderly', points: need.flags.elderly ? ELDERLY_POINTS : 0, max: maxOf('elderly'), on: !!need.flags.elderly },
    { key: 'wet', points: wet ? WET_POINTS : 0, max: maxOf('wet'), on: wet },
  ];
  const total = Math.min(100, Math.max(0, Math.round(parts.reduce((s, p) => s + p.points, 0))));
  return { total, parts };
}

function maxOf(k: PartKey): number {
  return { cold: COLD_POINTS.severe_cold_wave, unmet: UNMET_POINTS_MAX, women: WOMEN_CHILDREN_POINTS, elderly: ELDERLY_POINTS, wet: WET_POINTS }[k];
}

/** Used only to prove the breakdown matches core. */
export const coreScore = priority;

export type Reason = 'women' | 'elderly' | 'wet' | 'review';
/** The flags that put words in the "why" line, in the order they are read out. The cold level and the missing count are added by the page. */
export function reasonFlags(need: BoardNeed, shelter: Shelter, night: ColdNight): Reason[] {
  const out: Reason[] = [];
  if (need.flags.womenChildren || WC_PURPOSE.has(shelter.purpose)) out.push('women');
  if (need.flags.elderly) out.push('elderly');
  if (need.flags.wetNight || night.wet) out.push('wet');
  if (need.needsReview) out.push('review');
  return out;
}

/** Tone of the status spine: from the same cut-offs the old board used (70 and 55). A need that needs review is "info" until someone checks it. */
export function scoreTone(score: number, review: boolean): 'stop' | 'warn' | 'info' | 'idle' {
  if (review) return 'info';
  return score >= 70 ? 'stop' : score >= 55 ? 'warn' : 'idle';
}

/* ---------- filter tabs ---------- */

export type NeedTab = 'all' | 'women' | 'elderly' | 'wet' | 'review';
export const NEED_TABS: NeedTab[] = ['all', 'women', 'elderly', 'wet', 'review'];

export function matchesTab(need: BoardNeed, shelter: Shelter, night: ColdNight, tab: NeedTab): boolean {
  switch (tab) {
    case 'all': return true;
    case 'women': return need.flags.womenChildren || WC_PURPOSE.has(shelter.purpose);
    case 'elderly': return !!need.flags.elderly;
    case 'wet': return !!need.flags.wetNight || night.wet;
    case 'review': return !!need.needsReview;
  }
}

/* ---------- districts ---------- */

/** Display order for the legacy DUSIB labels. Anything the data has that is not listed follows alphabetically, then Unknown. */
const DISTRICT_ORDER = ['Central', 'East', 'New Delhi', 'North', 'North East', 'North West', 'Shahdara', 'South', 'South East', 'South West', 'West'];

/** Every district label in the shelter data (the 11 DUSIB labels plus Unknown), whether or not any need sits there today. */
export function districtLabels(shelters: { district: string }[]): string[] {
  const seen = new Set(shelters.map((s) => s.district).filter(Boolean));
  for (const d of DISTRICT_ORDER) seen.add(d);
  seen.add('Unknown');
  const rest = [...seen].filter((d) => !DISTRICT_ORDER.includes(d) && d !== 'Unknown').sort((a, b) => a.localeCompare(b));
  return [...DISTRICT_ORDER, ...rest, 'Unknown'];
}

/** Open requests per district label, zero included. A need whose district is blank counts under Unknown. */
export function openByDistrict(labels: string[], needs: BoardNeed[], districtOfSpot: (id: string) => string): { label: string; open: number }[] {
  const n = new Map(labels.map((l) => [l, 0]));
  for (const x of needs) {
    if (x.status !== 'open' || unitsOf(x.remaining) <= 0) continue;
    const d = districtOfSpot(x.shelterId) || 'Unknown';
    n.set(d, (n.get(d) ?? 0) + 1);
  }
  return [...n.entries()].map(([label, open]) => ({ label, open }));
}

/* ---------- the ranked list ---------- */

export interface NeedRow { need: BoardNeed; shelter: Shelter; score: number; units: number }

export interface RankArgs {
  data: Pick<BoardView, 'needs' | 'stock' | 'activeClaims' | 'night'>;
  spots: Map<string, Shelter>;
  filter?: BoardFilter;
  tab?: NeedTab;
  districtOfSpot: (id: string) => string;
  districtOfPoint: (id: string) => string;
}

/** Open needs with something still missing, after the district and item filters and the tab, highest score first (then most items missing, then id). */
export function rankNeeds(a: RankArgs): NeedRow[] {
  const f = a.filter ?? NO_FILTER;
  const view = filterBoard(a.data, f, { districtOfSpot: a.districtOfSpot, districtOfPoint: a.districtOfPoint });
  const rows: NeedRow[] = [];
  for (const need of view.needs) {
    if (need.status !== 'open') continue;
    const units = unitsOf(need.remaining);
    if (units <= 0) continue;
    const shelter = a.spots.get(need.shelterId);
    if (!shelter) continue;
    if (!matchesTab(need, shelter, a.data.night, a.tab ?? 'all')) continue;
    rows.push({ need, shelter, score: priority(need, shelter, a.data.night), units });
  }
  return rows.sort((x, y) => y.score - x.score || y.units - x.units || x.need.id.localeCompare(y.need.id));
}

/** Count per tab for the tab labels, with the district and item filters already applied. */
export function tabCounts(a: Omit<RankArgs, 'tab'>): Record<NeedTab, number> {
  const out = { all: 0, women: 0, elderly: 0, wet: 0, review: 0 } as Record<NeedTab, number>;
  for (const t of NEED_TABS) out[t] = rankNeeds({ ...a, tab: t }).length;
  return out;
}

/** Requests the unfiltered view would have shown, minus the ones ranked: the ones already met or closed tonight. */
export function metCount(needs: BoardNeed[]): number {
  return needs.filter((n) => n.status === 'closed' || unitsOf(n.remaining) === 0).length;
}

/* ---------- nearest stock ---------- */

export interface StockPick { item: Item; want: number; pointId: string | null; have: number; km: number | null; covers: boolean }

/**
 * For the items still missing (largest first, at most `limit`), the collection point to take them from: the nearest one that
 * can cover the whole count, else the one with the most stock. Distance is straight-line, and null when the spot has no
 * known location. `pointId` is null when no point holds the item at all.
 */
export function nearestStock(
  need: BoardNeed, at: { lat: number; lon: number } | null, stock: Stock[], points: { id: string; lat: number; lon: number }[], limit = 4,
): StockPick[] {
  const pt = new Map(points.map((p) => [p.id, p]));
  const wanted = ITEM_ORDER
    .map((item) => ({ item, want: Math.max(0, need.remaining[item] ?? 0) }))
    .filter((w) => w.want > 0)
    .sort((a, b) => b.want - a.want || ITEM_ORDER.indexOf(a.item) - ITEM_ORDER.indexOf(b.item))
    .slice(0, limit);
  return wanted.map(({ item, want }) => {
    let best: { pointId: string; have: number; km: number | null; covers: boolean } | null = null;
    for (const s of stock) {
      const have = s.available[item] ?? 0;
      const p = pt.get(s.pointId);
      if (have <= 0 || !p) continue;
      const km = at ? Math.round(haversineKm(at, p) * 10) / 10 : null;
      const cand = { pointId: s.pointId, have, km, covers: have >= want };
      if (!best || beats(cand, best)) best = cand;
    }
    return best ? { item, want, ...best } : { item, want, pointId: null, have: 0, km: null, covers: false };
  });
}

function beats(a: { have: number; km: number | null; covers: boolean; pointId: string }, b: typeof a): boolean {
  if (a.covers !== b.covers) return a.covers;
  if (!a.covers && a.have !== b.have) return a.have > b.have;
  if (a.km !== null && b.km !== null && a.km !== b.km) return a.km < b.km;
  return a.pointId < b.pointId;
}
