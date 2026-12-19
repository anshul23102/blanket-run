// Open-Meteo air quality (no key). Used for a smog hint: masks with blankets, and higher priority for
// elderly and children on severe nights. Non-commercial free tier; check terms for a CSR deployment.
import { USER_AGENT, type AirQuality, type TextFetch } from './types.js';

export const DELHI_AIR = { lat: 28.61, lon: 77.21 } as const;

export function airQualityUrl(p: { lat: number; lon: number } = DELHI_AIR): string {
  const q = new URLSearchParams({
    latitude: String(p.lat), longitude: String(p.lon), current: 'pm2_5,pm10,us_aqi', timezone: 'Asia/Kolkata',
  });
  return `https://air-quality-api.open-meteo.com/v1/air-quality?${q}`;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Pure: Open-Meteo JSON text -> AirQuality. Throws when there is no "current" block. */
export function parseAirQuality(body: string, fetchedAt: string): AirQuality {
  const j = JSON.parse(body) as { current?: Record<string, unknown> };
  const c = j.current;
  if (!c || typeof c.time !== 'string') throw new Error('Open-Meteo air quality: no current block');
  return { source: 'open-meteo', time: c.time, pm25: num(c.pm2_5), pm10: num(c.pm10), usAqi: num(c.us_aqi), fetchedAt };
}

export interface SmogHint { level: 'unknown' | 'ok' | 'poor' | 'severe'; masks: boolean; prioritiseVulnerable: boolean }

/**
 * Pure. US AQI bands: <=100 ok; 101-150 sensitive groups; 151-200 unhealthy -> masks; >200 very unhealthy -> also raise
 * priority for elderly and children. Without an AQI, PM2.5 (ug/m3) bands 55.5 / 150.5 stand in.
 */
export function smogHint(a: { usAqi: number | null; pm25: number | null }): SmogHint {
  const aqi = a.usAqi ?? (a.pm25 === null ? null : a.pm25 >= 150.5 ? 201 : a.pm25 >= 55.5 ? 151 : a.pm25 >= 35.5 ? 101 : 50);
  if (aqi === null) return { level: 'unknown', masks: false, prioritiseVulnerable: false };
  if (aqi > 200) return { level: 'severe', masks: true, prioritiseVulnerable: true };
  if (aqi > 150) return { level: 'poor', masks: true, prioritiseVulnerable: false };
  return { level: 'ok', masks: false, prioritiseVulnerable: false };
}

export async function fetchAirQuality(f: TextFetch, opts: { now?: Date } = {}): Promise<AirQuality> {
  const r = await f(airQualityUrl(), { method: 'GET', headers: { 'user-agent': USER_AGENT } });
  if (!r.ok) throw new Error(`Open-Meteo air quality ${r.status}`);
  return parseAirQuality(await r.text(), (opts.now ?? new Date()).toISOString());
}
