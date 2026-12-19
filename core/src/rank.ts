/**
 * Need priority and run ranking. Code decides priority; the LLM never does.
 *
 * priority(need) is a score from 0 to 100, the sum of five parts:
 *
 *   1. How cold tonight is (IMD level)        normal 10, cold 25, cold wave 40, severe cold wave 55
 *   2. How much is still missing              +1 for every 2 items not yet delivered, at most +20
 *   3. Women or children present              +10  (need flag, or a women/children/family shelter)
 *   4. Elderly people present                 +8
 *   5. Wet night (rain, fog-soaked bedding)   +7   (need flag, or the night itself is wet)
 *
 * The maximum is 55 + 20 + 10 + 8 + 7 = 100. A closed need scores 0.
 * The score is rounded to a whole number.
 *
 * rankRuns turns open needs into proposed runs: one per (need, item), taken
 * from the best collection point that has that item. "Best" means the nearest
 * point that can cover the whole remaining count; if none can, the point with
 * the most stock (nearest on a tie). qty is never more than the point's stock
 * or the need's remaining count. Shelters with an unknown location are skipped.
 * Runs are sorted by priority (high first), then by distance (short first).
 */
import type { CollectionPoint, ColdNight, ItemType, Need, Shelter, Stock } from './types.js';
import { ITEM_TYPES } from './types.js';
import { haversineKm, type LatLon } from './geo.js';

export const COLD_POINTS: Record<ColdNight['level'], number> = {
  normal: 10,
  cold: 25,
  cold_wave: 40,
  severe_cold_wave: 55,
};
export const UNMET_POINTS_PER_ITEM = 0.5;
export const UNMET_POINTS_MAX = 20;
export const WOMEN_CHILDREN_POINTS = 10;
export const ELDERLY_POINTS = 8;
export const WET_POINTS = 7;

const WOMEN_CHILDREN_SHELTERS: ReadonlySet<Shelter['purpose']> = new Set(['women', 'children', 'family']);

export interface Run {
  needId: string;
  shelterId: string;
  pointId: string;
  item: ItemType;
  qty: number;
  priority: number;
  distanceKm: number;
  /** The need's flags, added by the API (decorateRuns) so a volunteer sees why a run matters. */
  flags?: RunFlags;
}

export interface RunFlags {
  womenChildren: boolean; elderly: boolean; wetNight: boolean; womanVolunteer: boolean; washShelterBlankets: boolean;
}

function unmetCount(need: Need): number {
  let total = 0;
  for (const item of ITEM_TYPES) total += Math.max(0, need.remaining[item] ?? 0);
  return total;
}

export function priority(need: Need, shelter: Shelter, night: ColdNight): number {
  if (need.status !== 'open') return 0;
  let score = COLD_POINTS[night.level];
  score += Math.min(UNMET_POINTS_MAX, unmetCount(need) * UNMET_POINTS_PER_ITEM);
  if (need.flags.womenChildren || WOMEN_CHILDREN_SHELTERS.has(shelter.purpose)) score += WOMEN_CHILDREN_POINTS;
  if (need.flags.elderly) score += ELDERLY_POINTS;
  if (need.flags.wetNight || night.wet) score += WET_POINTS;
  return Math.min(100, Math.max(0, Math.round(score)));
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function rankRuns(
  needs: Need[],
  shelters: Map<string, Shelter>,
  stock: Stock[],
  points: CollectionPoint[],
  night: ColdNight,
  from?: LatLon,
): Run[] {
  const pointById = new Map(points.map((p) => [p.id, p]));
  const runs: Run[] = [];

  for (const need of needs) {
    if (need.status !== 'open') continue;
    const shelter = shelters.get(need.shelterId);
    if (!shelter || !shelter.locationKnown || shelter.lat === null || shelter.lon === null) continue;
    const dest = { lat: shelter.lat, lon: shelter.lon };
    const score = priority(need, shelter, night);

    for (const item of ITEM_TYPES) {
      const wanted = need.remaining[item] ?? 0;
      if (wanted <= 0) continue;

      let best: { pointId: string; qty: number; covers: boolean; distanceKm: number } | null = null;
      for (const s of stock) {
        const point = pointById.get(s.pointId);
        const have = s.available[item] ?? 0;
        if (!point || have <= 0) continue;
        const qty = Math.min(have, wanted);
        const leg = haversineKm(point, dest);
        const distanceKm = from ? haversineKm(from, point) + leg : leg;
        const cand = { pointId: s.pointId, qty, covers: qty === wanted, distanceKm };
        if (!best || better(cand, best)) best = cand;
      }
      if (best) {
        runs.push({
          needId: need.id,
          shelterId: shelter.id,
          pointId: best.pointId,
          item,
          qty: best.qty,
          priority: score,
          distanceKm: round1(best.distanceKm),
        });
      }
    }
  }

  return runs.sort((a, b) => b.priority - a.priority || a.distanceKm - b.distanceKm);
}

type Candidate = { qty: number; covers: boolean; distanceKm: number };
function better(a: Candidate, b: Candidate): boolean {
  if (a.covers !== b.covers) return a.covers;
  if (!a.covers && a.qty !== b.qty) return a.qty > b.qty;
  return a.distanceKm < b.distanceKm;
}
