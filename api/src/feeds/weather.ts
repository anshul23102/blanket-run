// Open-Meteo "right now" for Delhi (no key): current temperature, feels-like, humidity, wind, sky.
// This is a model reading for the city, not a station reading. It is shown as "Open-Meteo model", with its age.
// The cold-night LEVEL still comes from the colder-adjusted forecast in cold-check.ts; this is the live number on screen.
import { USER_AGENT, type TextFetch, type WeatherNow } from './types.js';

export const DELHI_WEATHER = { lat: 28.61, lon: 77.21 } as const;

export function weatherUrl(p: { lat: number; lon: number } = DELHI_WEATHER): string {
  const q = new URLSearchParams({
    latitude: String(p.lat), longitude: String(p.lon),
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day',
    timezone: 'Asia/Kolkata',
  });
  return `https://api.open-meteo.com/v1/forecast?${q}`;
}

const num = (v: unknown, lo: number, hi: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null;
const round1 = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10);

/** Pure: Open-Meteo JSON text -> WeatherNow. Throws when there is no usable temperature. */
export function parseWeather(body: string, fetchedAt: string): WeatherNow {
  const j = JSON.parse(body) as { current?: Record<string, unknown> };
  const c = j.current;
  if (!c || typeof c.time !== 'string') throw new Error('Open-Meteo weather: no current block');
  const tempC = num(c.temperature_2m, -30, 60);
  if (tempC === null) throw new Error('Open-Meteo weather: no temperature');
  return {
    source: 'open-meteo',
    time: c.time,
    tempC: round1(tempC) as number,
    feelsLikeC: round1(num(c.apparent_temperature, -40, 70)),
    humidityPct: (() => { const h = num(c.relative_humidity_2m, 0, 100); return h === null ? null : Math.round(h); })(),
    windKmh: round1(num(c.wind_speed_10m, 0, 400)),
    code: (() => { const w = num(c.weather_code, 0, 99); return w === null ? null : Math.round(w); })(),
    isDay: c.is_day === 1 ? true : c.is_day === 0 ? false : null,
    fetchedAt,
  };
}

export async function fetchWeather(f: TextFetch, opts: { now?: Date } = {}): Promise<WeatherNow> {
  const r = await f(weatherUrl(), { method: 'GET', headers: { 'user-agent': USER_AGENT } });
  if (!r.ok) throw new Error(`Open-Meteo weather ${r.status}`);
  return parseWeather(await r.text(), (opts.now ?? new Date()).toISOString());
}
