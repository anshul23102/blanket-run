import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseAirQuality, airQualityUrl, smogHint, fetchAirQuality } from '../src/feeds/air-quality.js';
import type { TextFetch } from '../src/feeds/types.js';

const json = readFileSync(new URL('./fixtures/feeds/air-quality.json', import.meta.url), 'utf8');
const at = '2026-12-19T04:00:00.000Z';

describe('Open-Meteo air quality', () => {
  it('builds a keyless URL for Delhi', () => {
    const u = new URL(airQualityUrl());
    expect(u.host).toBe('air-quality-api.open-meteo.com');
    expect(u.searchParams.get('current')).toBe('pm2_5,pm10,us_aqi');
    expect(u.searchParams.get('timezone')).toBe('Asia/Kolkata');
  });
  it('parses the real response', () => {
    expect(parseAirQuality(json, at)).toEqual({ source: 'open-meteo', time: '2026-12-19T09:30', pm25: 101, pm10: 105.5, usAqi: 164, fetchedAt: at });
  });
  it('nulls for missing values, throws for garbage', () => {
    expect(parseAirQuality(JSON.stringify({ current: { time: 't', pm2_5: null } }), at)).toMatchObject({ pm25: null, pm10: null, usAqi: null });
    expect(() => parseAirQuality('{}', at)).toThrow();
    expect(() => parseAirQuality('nope', at)).toThrow();
  });
  it('smog hint bands (US AQI); real reading of 164 asks for masks', () => {
    expect(smogHint({ usAqi: 40, pm25: 9 })).toEqual({ level: 'ok', masks: false, prioritiseVulnerable: false });
    expect(smogHint({ usAqi: 164, pm25: 101 })).toEqual({ level: 'poor', masks: true, prioritiseVulnerable: false });
    expect(smogHint({ usAqi: 230, pm25: 140 })).toEqual({ level: 'severe', masks: true, prioritiseVulnerable: true });
    expect(smogHint({ usAqi: 320, pm25: 300 }).level).toBe('severe');
  });
  it('falls back to PM2.5 when AQI is missing; unknown when both are', () => {
    expect(smogHint({ usAqi: null, pm25: 160 }).level).toBe('severe');
    expect(smogHint({ usAqi: null, pm25: null })).toEqual({ level: 'unknown', masks: false, prioritiseVulnerable: false });
  });
  it('fetch wrapper does one GET', async () => {
    let n = 0;
    const f: TextFetch = async (_u, init) => { n++; expect(init?.method).toBe('GET'); return { ok: true, status: 200, text: async () => json }; };
    expect((await fetchAirQuality(f, { now: new Date(at) })).usAqi).toBe(164);
    expect(n).toBe(1);
    await expect(fetchAirQuality(async () => ({ ok: false, status: 500, text: async () => '' }))).rejects.toThrow(/500/);
  });
});
