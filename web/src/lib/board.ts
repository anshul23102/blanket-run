// Pure logic for the coordinator board and the night report: no React, no I/O, so it is easy to test.
// Rule used everywhere: a number we do not have is null and is shown as "unknown", never as 0.
import { ITEM_ORDER, type BoardNeed, type BoardView, type Claim, type DataQuality, type NightSnapshots, type Outcomes, type Stock } from '../types';

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const rec = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/**
 * The API sends `outcomes`. An older build sent `metrics` (with clustersCoveredBefore11pm) and the first web
 * version read requestsMet24h/requestsTotal. Accept all three; anything missing becomes null.
 */
export function normalizeOutcomes(raw: unknown): Outcomes | null {
  const o = rec(raw);
  if (!o) return null;
  const met = rec(o.needsMetWithin24h);
  return {
    clustersCoveredBefore11: num(o.clustersCoveredBefore11) ?? num(o.clustersCoveredBefore11pm),
    clustersTotal: num(o.clustersTotal),
    needsMetWithin24h: {
      met: num(met?.met) ?? num(o.requestsMet24h),
      total: num(met?.total) ?? num(o.requestsTotal),
    },
    coldWaveNight: o.coldWaveNight === true || o.coldWave === true,
  };
}

/** Make a /board reply safe to render, whichever API version sent it. */
export function normalizeBoard(raw: unknown): BoardView {
  const r = (rec(raw) ?? {}) as Record<string, unknown>;
  const list = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
  const outcomes = normalizeOutcomes(r.outcomes ?? r.metrics) ?? undefined;
  return { ...(r as object), night: r.night, needs: list(r.needs), stock: list(r.stock), runs: list(r.runs), activeClaims: list(r.activeClaims), outcomes } as BoardView;
}

/** "7/12", or "unknown" when either side is not known (or the denominator is 0). */
export function fmtRatio(n: number | null, total: number | null): string {
  if (n === null || total === null || total <= 0) return 'unknown';
  return `${n}/${total}`;
}

export interface DataQualityParts { reporting: number | null; total: number | null; asOf: string | null; missing: number | null }
export function dataQualityParts(dq: DataQuality | undefined): DataQualityParts {
  const r = dq?.shelterReporting ?? null;
  return {
    reporting: r ? r.reporting : null,
    total: r ? r.total : null,
    asOf: dq?.officialAsOf ?? null,
    missing: r ? Math.max(0, r.total - r.reporting) : null,
  };
}

export const unitsOf = (c: Record<string, number | undefined>): number => ITEM_ORDER.reduce((s, k) => s + Math.max(0, c[k] ?? 0), 0);

/** Units still to deliver across open needs. */
export function unmetUnits(needs: BoardNeed[]): number {
  return needs.filter((n) => n.status === 'open').reduce((s, n) => s + unitsOf(n.remaining), 0);
}

/** Held claims that lapse within `mins` minutes (the 45-minute hold is about to give the stock back). */
export function holdsExpiringSoon(claims: Claim[], now: number, mins = 10): number {
  return claims.filter((c) => {
    if (c.status !== 'held') return false;
    const left = Date.parse(c.expiresAt) - now;
    return left > 0 && left <= mins * 60_000;
  }).length;
}

export interface GapRow { district: string; unmet: number; stock: number; gap: number; shelters: number; claims: number }

/**
 * Needs against stock by district, biggest gap first. A collection point has no district of its own, so the
 * caller says which one it sits in (the app uses the nearest located shelter). Coordinators only.
 */
export function districtGaps(a: {
  needs: BoardNeed[]; stock: Stock[]; claims: Claim[]; districtOfSpot: (id: string) => string; districtOfPoint: (id: string) => string;
}): GapRow[] {
  const rows = new Map<string, GapRow>();
  const row = (d: string) => {
    const key = d || 'unknown';
    let r = rows.get(key);
    if (!r) rows.set(key, (r = { district: key, unmet: 0, stock: 0, gap: 0, shelters: 0, claims: 0 }));
    return r;
  };
  const needSpot = new Map(a.needs.map((n) => [n.id, n.shelterId]));
  for (const n of a.needs) {
    if (n.status !== 'open') continue;
    const u = unitsOf(n.remaining);
    if (u <= 0) continue;
    const r = row(a.districtOfSpot(n.shelterId));
    r.unmet += u;
    r.shelters += 1;
  }
  for (const s of a.stock) row(a.districtOfPoint(s.pointId)).stock += unitsOf(s.available);
  for (const c of a.claims) {
    if (c.status !== 'held' && c.status !== 'picked') continue;
    const sp = needSpot.get(c.needId);
    if (sp) row(a.districtOfSpot(sp)).claims += 1;
  }
  const out = [...rows.values()].filter((r) => r.unmet > 0 || r.stock > 0 || r.claims > 0);
  for (const r of out) r.gap = Math.max(0, r.unmet - r.stock);
  return out.sort((x, y) => y.gap - x.gap || y.unmet - x.unmet || x.district.localeCompare(y.district));
}

/* ---------- the "9 PM → 11 PM → now" strip ---------- */

export interface NightSample { night: string; nine: number | null; eleven: number | null }
export interface NightStripView { nine: number | null; eleven: number | null; now: number }

/** Which evening a moment belongs to: before noon it is still last night. */
export function nightKey(d: Date): string {
  const x = new Date(d);
  if (x.getHours() < 12) x.setDate(x.getDate() - 1);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

/**
 * Fallback when the API sends no snapshots: this device keeps the first reading it saw in the 9 PM window
 * (21:00 to 22:29) and the 11 PM window (23:00 to 00:29). It is never overwritten and never invented.
 */
export function recordSample(prev: NightSample | null, now: Date, unmet: number): NightSample {
  const night = nightKey(now);
  const s: NightSample = prev && prev.night === night ? { ...prev } : { night, nine: null, eleven: null };
  const m = (now.getHours() < 12 ? now.getHours() + 24 : now.getHours()) * 60 + now.getMinutes();
  if (m >= 21 * 60 && m < 22 * 60 + 30 && s.nine === null) s.nine = unmet;
  if (m >= 23 * 60 && m < 24 * 60 + 30 && s.eleven === null) s.eleven = unmet;
  return s;
}

export function nightStrip(server: NightSnapshots | undefined, local: NightSample | null, nowUnmet: number): NightStripView {
  return { nine: server?.nine ?? local?.nine ?? null, eleven: server?.eleven ?? local?.eleven ?? null, now: nowUnmet };
}

/** The latest drop logged at a street spot tonight, if any. */
export function coverageFor<T extends { spotId: string; at: string }>(spotId: string, coverage: T[] = []): T | undefined {
  return coverage.filter((c) => c.spotId === spotId).sort((a, b) => b.at.localeCompare(a.at))[0];
}
