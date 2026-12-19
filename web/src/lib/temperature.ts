// One place that decides what a temperature on screen means: the value, where it came from, how old it is, and
// whether it is simulated. Every screen shows a temperature through temperatureReading() + temperatureCaption(),
// so the demo can never pass a made-up number off as a real one.
import type { ColdNight } from '../types';

/** What /night may carry beyond the core ColdNight (api/src/cold-check.ts NightResult). All optional. */
export type NightInput = ColdNight & { source?: string; fetchedAt?: string; stale?: boolean; forecastMinC?: number; officialAlert?: boolean };

export type TempSource = 'demo' | 'recorded-sample' | 'open-meteo' | 'unknown';
export interface TempReading {
  value: number;
  source: TempSource;
  /** ISO time (or a bare date) the value was fetched/recorded; null when there is no real time (demo). */
  asOf: string | null;
  simulated: boolean;
  /** The raw forecast when the shown value is that forecast minus the server's warm-bias adjustment. */
  forecastC: number | null;
  stale: boolean;
}

/** The single demo temperature (simulated). mock.ts seeds its night from this. */
export const DEMO_TEMP_C = 3;

export function temperatureReading(night: NightInput, ctx: { demo: boolean; past?: boolean }): TempReading {
  const base = { value: night.minTempC, forecastC: null, stale: false };
  if (ctx.demo) return { ...base, source: 'demo', asOf: null, simulated: true };
  // A replayed night comes from a bundled sample file, not a live reading: never shown as real.
  if (ctx.past) return { ...base, source: 'recorded-sample', asOf: night.date, simulated: true };
  const fc = typeof night.forecastMinC === 'number' && night.forecastMinC !== night.minTempC ? night.forecastMinC : null;
  return {
    ...base,
    source: night.source === 'open-meteo' ? 'open-meteo' : 'unknown',
    asOf: night.fetchedAt ?? night.date ?? null,
    simulated: false,
    forecastC: fc,
    stale: night.stale === true,
  };
}

export interface Caption { hi: string; en: string }

function age(asOf: string, now: number): { hi: string; en: string } | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(asOf)) return { hi: asOf, en: asOf }; // a date, not a time of day
  const ms = now - Date.parse(asOf);
  if (!Number.isFinite(ms)) return null;
  const m = Math.max(0, Math.round(ms / 60_000));
  if (m < 2) return { hi: 'अभी', en: 'just now' };
  if (m < 60) return { hi: `${m} मिनट पहले`, en: `${m} min ago` };
  const h = Math.round(m / 60);
  if (h < 48) return { hi: `${h} घंटे पहले`, en: `${h} h ago` };
  const d = Math.round(h / 24);
  return { hi: `${d} दिन पहले`, en: `${d} days ago` };
}

/** The line shown next to the number. Simulated values say so, in both languages, in the same words everywhere. */
export function temperatureCaption(r: TempReading, now: number = Date.now()): Caption {
  if (r.source === 'demo') return { hi: 'सिम्युलेटेड / डेमो', en: 'Simulated / Demo' };
  if (r.source === 'recorded-sample') return { hi: `सिम्युलेटेड / डेमो · दर्ज रात ${r.asOf ?? ''}`.trim(), en: `Simulated / Demo · recorded night ${r.asOf ?? ''}`.trim() };
  const a = r.asOf ? age(r.asOf, now) : null;
  const src = r.source === 'open-meteo' ? { hi: 'पूर्वानुमान (Open-Meteo)', en: 'Forecast (Open-Meteo)' } : { hi: 'स्रोत नहीं बताया गया', en: 'Source not stated' };
  const adj = r.forecastC !== null ? { hi: ` · मूल अनुमान ${r.forecastC}°C, ठंडी तरफ़ समायोजित`, en: ` · raw forecast ${r.forecastC}°C, adjusted colder` } : { hi: '', en: '' };
  const stale = r.stale ? { hi: ' · पुराना, नया नहीं मिला', en: ' · old, no fresh reading' } : { hi: '', en: '' };
  return {
    hi: `${src.hi}${a ? ` · ${a.hi}` : ''}${adj.hi}${stale.hi}`,
    en: `${src.en}${a ? ` · ${a.en}` : ''}${adj.en}${stale.en}`,
  };
}
