// Tonight's ColdNight for the API: the hourly cold-check's stored night (cold-check.ts,
// NIGHT#<date>), falling back to a labelled simulated night only when nothing is stored.
import type { ColdNight } from '../../core/src/types.js';
import { coldLevel } from '../../core/src/cold.js';
import { nightDate, type NightStore } from './cold-check.js';

const IST_OFFSET_MS = 330 * 60_000;
const HOUR = 3_600_000;
const istDate = (d: Date) => new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);

/** The night a moment belongs to: 12:00 IST on day D up to 11:59 IST on D+1 is night D. */
export const nightKey = (d: Date) => istDate(new Date(d.getTime() - 12 * HOUR));

/** Used until cold-check stores a real forecast night: the recorded 15 Jan 2026 minimum, labelled simulated. */
export function simulatedNight(now: Date): ColdNight & { simulated: true } {
  const minTempC = Number(process.env.DEMO_NIGHT_MIN_C ?? 2.9);
  return { date: nightKey(now), minTempC, departureC: null, wet: false, level: coldLevel(minTempC, null), simulated: true };
}

export type ApiNight = ColdNight & { simulated?: boolean; stale?: boolean; source?: string };

/**
 * getNight backed by the night store:
 *  1. the stored night for tonight's date (cold-check's 09:00 IST boundary);
 *  2. else the most recent stored night, marked stale:true;
 *  3. else (nothing stored at all) simulatedNight(now), marked simulated:true.
 * Store errors propagate: a DynamoDB failure is not "nothing stored".
 * Results are cached for `cacheMs` (default 60 s) per date, so busy routes read once a minute.
 */
export function createGetNight(store: Pick<NightStore, 'get' | 'latest'>, opts: { cacheMs?: number } = {}) {
  const cacheMs = opts.cacheMs ?? 60_000;
  let cached: { date: string; at: number; night: ApiNight } | undefined;
  return async (now: Date): Promise<ApiNight> => {
    const date = nightDate(now);
    if (cached && cached.date === date && Date.now() - cached.at < cacheMs) return cached.night;
    const exact = await store.get(date);
    let night: ApiNight;
    if (exact) night = { ...exact, simulated: false };
    else {
      const last = await store.latest();
      night = last ? { ...last, stale: true, simulated: false } : simulatedNight(now);
    }
    cached = { date, at: Date.now(), night };
    return night;
  };
}
