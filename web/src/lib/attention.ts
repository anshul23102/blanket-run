// "What needs attention tonight", computed by code, never by a model. Pure: no React, no I/O, no clock of its own.
// Reuses the priority score from core/src/rank.ts (passed in as `score`) and the claim / stock / silence rules in
// lib/board-next.ts. Counts only: nothing here reads or returns a name, a phone number or a person's position.
import { ITEM_ORDER, type BoardNeed, type Claim, type DataQuality, type Sighting, type Stock } from '../types';
import { unitsOf } from './board';
import { coverOf, demandFromNeeds, stockTotals } from '../components/stock/stockLogic';
import { EXPIRING_MINS, expiringClaims, lowStock, silentNeeds } from './board-next';

export type AttentionKind = 'expiring' | 'need' | 'sensitive' | 'review' | 'lowstock' | 'silent' | 'reporting' | 'sighting';
/** stop = act now, warn = tonight, info = check. Same words as the status tags (DESIGN-V3 section 5.4). */
export type AttentionTone = 'stop' | 'warn' | 'info';

export interface AttentionItem {
  kind: AttentionKind;
  /** Stable React key. */
  key: string;
  tone: AttentionTone;
  /** Higher sorts first. Fixed per kind, with the need score breaking ties inside a kind. */
  rank: number;
  /** The one page the row's action opens. */
  href: string;
  /** Numbers and ids the text needs (the page turns them into words in the active language). */
  p: { n?: number; min?: number; score?: number; units?: number; spotId?: string; pointId?: string; item?: string; have?: number; want?: number; more?: number; total?: number };
}

/** A need is "high" when its priority is at least this (same cut-off the old board used for a hot card). */
export const HIGH_PRIORITY = 70;
export const MID_PRIORITY = 55;

const openUnits = (n: BoardNeed): number => (n.status === 'open' ? unitsOf(n.remaining) : 0);

export interface AttentionInput {
  needs: BoardNeed[];
  claims: Claim[];
  stock: Stock[];
  sightings?: Sighting[];
  dataQuality?: DataQuality;
  now: number;
  /** core `priority()` for one need (0 when the need's place is unknown). */
  score: (n: BoardNeed) => number;
  /** True when the place is a sensitive street cluster (women and children). Never returned to the page, only counted. */
  sensitiveSpot?: (spotId: string) => boolean;
  /** Maximum rows. Default 5. */
  limit?: number;
}

/** All attention rows, most urgent first, cut to `limit`. `total` says how many there were before the cut. */
export function computeAttention(a: AttentionInput): { items: AttentionItem[]; total: number } {
  const out: AttentionItem[] = [];
  const open = a.needs.filter((n) => openUnits(n) > 0);

  // 1. Holds about to lapse: the stock goes back on the shelf in minutes.
  const exp = expiringClaims(a.claims, a.now, EXPIRING_MINS);
  if (exp.length > 0) {
    const min = Math.max(1, Math.ceil((Date.parse(exp[0]!.expiresAt) - a.now) / 60_000));
    out.push({ kind: 'expiring', key: 'expiring', tone: 'stop', rank: 1000, href: '#/runs', p: { n: exp.length, min } });
  }

  // 2. The most urgent unmet need, by core's score.
  const scored = open
    .map((n) => ({ n, score: a.score(n), units: openUnits(n) }))
    .sort((x, y) => y.score - x.score || y.units - x.units || x.n.id.localeCompare(y.n.id));
  const top = scored[0];
  if (top) {
    out.push({
      kind: 'need', key: `need-${top.n.id}`, tone: top.score >= HIGH_PRIORITY ? 'stop' : 'warn', rank: 900 + top.score / 10,
      href: `#/needs/${encodeURIComponent(top.n.id)}`, p: { score: top.score, units: top.units, spotId: top.n.shelterId },
    });
  }

  // 3. Sensitive groups: women, children or elderly present, or a sensitive street cluster. A count and the worst one.
  const sens = scored.filter(({ n }) => n.flags.womenChildren || n.flags.elderly || a.sensitiveSpot?.(n.shelterId) === true);
  const sensTop = sens.find((s) => s.n.id !== top?.n.id) ?? sens[0];
  if (sensTop && sens.length > 0) {
    out.push({
      kind: 'sensitive', key: 'sensitive', tone: 'stop', rank: 800 + sensTop.score / 10,
      href: `#/needs/${encodeURIComponent(sensTop.n.id)}`, p: { n: sens.length, score: sensTop.score },
    });
  }

  // 4. Collection points running dry for something someone is waiting for.
  const low = lowStock(a.needs, a.stock);
  if (low[0]) {
    const pts = new Set(low.map((l) => l.pointId));
    out.push({
      kind: 'lowstock', key: `low-${low[0].pointId}-${low[0].item}`, tone: 'warn', rank: 600,
      href: `#/stock/${encodeURIComponent(low[0].pointId)}`,
      p: { pointId: low[0].pointId, item: low[0].item, have: low[0].have, want: low[0].want, more: pts.size - 1 },
    });
  }

  // 5. Requests flagged "needs review" (counts far above the shelter's capacity).
  const review = a.needs.filter((n) => n.needsReview === true && n.status === 'open');
  if (review.length > 0) {
    out.push({ kind: 'review', key: 'review', tone: 'info', rank: 550, href: `#/needs/${encodeURIComponent(review[0]!.id)}`, p: { n: review.length } });
  }

  // 6. Places with an open need that have not updated tonight. Silence is not "fine".
  const quiet = silentNeeds(a.needs, a.now);
  if (quiet[0]) {
    out.push({ kind: 'silent', key: 'silent', tone: 'info', rank: 500, href: `#/needs/${encodeURIComponent(quiet[0].id)}`, p: { n: quiet.length, spotId: quiet[0].shelterId } });
  }

  // 7. People moved or cleared tonight (landmarks only on the map).
  const moved = (a.sightings ?? []).filter((s) => s.kind === 'eviction' || s.kind === 'moved' || s.kind === 'cleared');
  if (moved.length > 0) out.push({ kind: 'sighting', key: 'sighting', tone: 'info', rank: 450, href: '#/map', p: { n: moved.length } });

  // 8. Official locations that have not filed a report: a gap in what we know.
  const r = a.dataQuality?.shelterReporting;
  if (r && r.total > 0 && r.reporting < r.total) {
    const missing = r.total - r.reporting;
    out.push({ kind: 'reporting', key: 'reporting', tone: r.reporting / r.total < 0.5 ? 'warn' : 'info', rank: r.reporting / r.total < 0.5 ? 650 : 400, href: '#/districts', p: { n: missing, total: r.total } });
  }

  out.sort((x, y) => y.rank - x.rank || x.key.localeCompare(y.key));
  return { items: out.slice(0, a.limit ?? 5), total: out.length };
}

/* ---------- small pure helpers the dashboard reads ---------- */

/** Open needs bucketed by priority: act now (70 and above), tonight (55 to 69), watch (below 55). */
export function priorityBuckets(needs: BoardNeed[], score: (n: BoardNeed) => number): { high: number; mid: number; low: number; total: number } {
  const r = { high: 0, mid: 0, low: 0, total: 0 };
  for (const n of needs) {
    if (openUnits(n) <= 0) continue;
    const s = score(n);
    r.total += 1;
    if (s >= HIGH_PRIORITY) r.high += 1;
    else if (s >= MID_PRIORITY) r.mid += 1;
    else r.low += 1;
  }
  return r;
}

/**
 * Items asked for, taken, picked up and delivered tonight. The API sends only live claims, so delivered is what is left
 * after the others: requested - still short - held - picked up. `taken` = requested - still short (held, picked or delivered).
 */
export function claimFunnel(needs: BoardNeed[], claims: Claim[]): { requested: number; taken: number; picked: number; delivered: number } {
  const requested = needs.reduce((s, n) => s + unitsOf(n.requested), 0);
  const short = needs.reduce((s, n) => s + (n.status === 'open' ? unitsOf(n.remaining) : 0), 0);
  const held = claims.filter((c) => c.status === 'held').reduce((s, c) => s + c.qty, 0);
  const picked = claims.filter((c) => c.status === 'picked').reduce((s, c) => s + c.qty, 0);
  const taken = Math.max(0, requested - short);
  const delivered = Math.max(0, taken - held - picked);
  return { requested, taken, picked: picked + delivered, delivered };
}

export interface CoverRow { item: (typeof ITEM_ORDER)[number]; have: number; asked: number; nights: number | null }

/**
 * Nights of cover per item: stock across all collection points divided by what was asked for tonight (one night's demand).
 * It is a proxy: real cover needs a few nights of outflow, which we do not have yet. `nights` is null when nothing was asked.
 */
export function stockCover(stock: Stock[], needs: BoardNeed[]): CoverRow[] {
  const rows: CoverRow[] = [];
  const totals = stockTotals(stock);
  const demand = demandFromNeeds(needs);
  for (const item of ITEM_ORDER) {
    const known = stock.some((s) => s.available[item] !== undefined);
    const have = totals[item] ?? 0;
    const asked = demand[item] ?? 0;
    if (!known && asked === 0) continue;
    // the same two functions as the Stock page, so both screens always show the same stock, the same ask and the same nights
    rows.push({ item, have, asked, nights: coverOf(have, asked).nights });
  }
  // least cover first; items nobody asked for go last
  return rows.sort((x, y) => (x.nights ?? Infinity) - (y.nights ?? Infinity) || ITEM_ORDER.indexOf(x.item) - ITEM_ORDER.indexOf(y.item));
}
