import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseWeather, weatherUrl, fetchWeather } from '../src/feeds/weather.js';
import { createMemoryFeedReader } from '../src/feeds/reader.js';
import { createHandler } from '../src/http.js';
import type { TextFetch } from '../src/feeds/types.js';

const json = readFileSync(new URL('./fixtures/feeds/weather-current.json', import.meta.url), 'utf8');
const at = '2026-12-20T01:00:00.000Z';

describe('Open-Meteo current weather', () => {
  it('builds a keyless URL for Delhi', () => {
    const u = new URL(weatherUrl());
    expect(u.host).toBe('api.open-meteo.com');
    expect(u.searchParams.get('current')).toContain('temperature_2m');
    expect(u.searchParams.get('timezone')).toBe('Asia/Kolkata');
  });
  it('parses the response shape', () => {
    expect(parseWeather(json, at)).toEqual({ source: 'open-meteo', time: '2026-12-20T06:30', tempC: 11.4, feelsLikeC: 9.8, humidityPct: 87, windKmh: 6.2, code: 45, isDay: true, fetchedAt: at });
  });
  it('nulls for missing extras, throws without a temperature or on garbage', () => {
    expect(parseWeather(JSON.stringify({ current: { time: 't', temperature_2m: 5 } }), at)).toMatchObject({ tempC: 5, feelsLikeC: null, humidityPct: null, windKmh: null, code: null, isDay: null });
    expect(() => parseWeather(JSON.stringify({ current: { time: 't', temperature_2m: null } }), at)).toThrow();
    expect(() => parseWeather(JSON.stringify({ current: { time: 't', temperature_2m: 999 } }), at)).toThrow();
    expect(() => parseWeather('{}', at)).toThrow();
    expect(() => parseWeather('nope', at)).toThrow();
  });
  it('fetch wrapper does one GET and rejects non-200', async () => {
    let n = 0;
    const f: TextFetch = async (_u, init) => { n++; expect(init?.method).toBe('GET'); return { ok: true, status: 200, text: async () => json }; };
    expect((await fetchWeather(f, { now: new Date(at) })).tempC).toBe(11.4);
    expect(n).toBe(1);
    await expect(fetchWeather(async () => ({ ok: false, status: 500, text: async () => '' }))).rejects.toThrow(/500/);
  });
});

describe('GET /weather (public)', () => {
  const night = async () => ({ date: '2026-12-20', minTempC: 5, level: 'cold', wet: false }) as never;
  const call = async (feeds?: ReturnType<typeof createMemoryFeedReader>) => {
    const h = createHandler({ getNight: night, feeds } as never);
    return h({ version: '2.0', routeKey: 'GET /weather', rawPath: '/weather', rawQueryString: '', headers: {}, requestContext: { http: { method: 'GET', path: '/weather' } }, isBase64Encoded: false } as never);
  };
  it('returns stored conditions with no sign-in', async () => {
    const w = parseWeather(json, at);
    const r = await call(createMemoryFeedReader({ alerts: [], occupancy: null, air: { aqi: 164, asOf: 'x' } }, w));
    expect(r.statusCode).toBe(200);
    const b = JSON.parse(r.body as string);
    expect(b.weather.tempC).toBe(11.4);
    expect(b.air.aqi).toBe(164);
  });
  it('returns nulls, not an error, when nothing is stored or no reader exists', async () => {
    for (const feeds of [createMemoryFeedReader({ alerts: [], occupancy: null, air: null }), undefined]) {
      const r = await call(feeds);
      expect(r.statusCode).toBe(200);
      expect(JSON.parse(r.body as string)).toMatchObject({ weather: null, air: null });
    }
  });
});
