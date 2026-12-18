import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  fetchNight, forecastUrl, nightDate, parseForecast, runColdCheck, NightUnavailable, WARM_BIAS_C,
  type FetchFn, type NightResult, type NightStore,
} from '../src/cold-check.js';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/open-meteo-delhi.json', import.meta.url), 'utf8'));
const withDaily = (patch: Record<string, unknown[]>) => ({ ...fixture, daily: { ...fixture.daily, ...patch } });
const okFetch = (body: unknown, urls: string[] = []): FetchFn => async (url) => {
  urls.push(url);
  return { ok: true, status: 200, json: async () => structuredClone(body) };
};
const failFetch: FetchFn = async () => { throw new TypeError('fetch failed: ENOTFOUND api.open-meteo.com'); };

function memoryStore(initial: NightResult[] = []): NightStore & { all: Map<string, NightResult> } {
  const all = new Map(initial.map((n) => [n.date, n]));
  return {
    all,
    get: async (d) => all.get(d) ?? null,
    latest: async () => [...all.values()].sort((a, b) => b.date.localeCompare(a.date))[0] ?? null,
    put: async (n) => { all.set(n.date, n); },
  };
}

describe('fetchNight', () => {
  it('fixture forecast min 6.0 C -> minTempC 3.0 and cold_wave (3 C warm-bias correction)', async () => {
    const urls: string[] = [];
    const night = await fetchNight('2026-12-18', okFetch(fixture, urls));
    expect(WARM_BIAS_C).toBe(3);
    expect(night).toMatchObject({ date: '2026-12-18', minTempC: 3.0, departureC: null, wet: false, level: 'cold_wave', forecastMinC: 6.0 });
    expect(night.stale).toBeUndefined();
    expect(urls[0]).toContain('latitude=28.58');
    expect(urls[0]).toContain('longitude=77.2');
    expect(urls[0]).toContain('daily=temperature_2m_min%2Cprecipitation_sum');
    expect(urls[0]).toContain('timezone=Asia%2FKolkata');
  });

  it('a network error returns the last stored night with stale:true', async () => {
    const last: NightResult = { date: '2026-12-17', minTempC: 4.5, departureC: null, wet: true, level: 'cold', source: 'open-meteo' };
    const night = await fetchNight('2026-12-18', failFetch, memoryStore([last]));
    expect(night).toEqual({ ...last, stale: true });
  });

  it('prefers the stored night for the same date when the fetch fails', async () => {
    const a: NightResult = { date: '2026-12-17', minTempC: 9, departureC: null, wet: false, level: 'cold', source: 'open-meteo' };
    const b: NightResult = { date: '2026-12-18', minTempC: 2, departureC: null, wet: false, level: 'severe_cold_wave', source: 'open-meteo' };
    expect((await fetchNight('2026-12-18', failFetch, memoryStore([a, b]))).minTempC).toBe(2);
  });

  it('an HTTP error or malformed body also falls back; with nothing stored it throws', async () => {
    const http500: FetchFn = async () => ({ ok: false, status: 500, json: async () => ({}) });
    const store = memoryStore([{ date: '2026-12-10', minTempC: 8, departureC: null, wet: false, level: 'cold', source: 'open-meteo' }]);
    expect((await fetchNight('2026-12-18', http500, store)).stale).toBe(true);
    expect((await fetchNight('2026-12-18', okFetch({ error: true, reason: 'bad' }), store)).stale).toBe(true);
    await expect(fetchNight('2026-12-18', failFetch, memoryStore())).rejects.toBeInstanceOf(NightUnavailable);
    await expect(fetchNight('2026-12-18', failFetch)).rejects.toBeInstanceOf(NightUnavailable);
  });

  it('wet: more than 0.5 mm of rain before the night, or fog', async () => {
    expect(parseForecast('2026-12-18', withDaily({ precipitation_sum: [0.5, 0] })).wet).toBe(false);
    expect(parseForecast('2026-12-18', withDaily({ precipitation_sum: [0.6, 0] })).wet).toBe(true);
    expect(parseForecast('2026-12-18', withDaily({ weather_code: [3, 45] })).wet).toBe(true);
    expect(parseForecast('2026-12-18', withDaily({ weather_code: [48, 1] })).wet).toBe(true);
  });

  it('levels follow IMD plains rules after correction', () => {
    expect(parseForecast('2026-12-18', withDaily({ temperature_2m_min: [9, 4.9] })).level).toBe('severe_cold_wave'); // 1.9
    expect(parseForecast('2026-12-18', withDaily({ temperature_2m_min: [9, 12] })).level).toBe('cold'); // 9.0
    expect(parseForecast('2026-12-18', withDaily({ temperature_2m_min: [9, 15] })).level).toBe('normal'); // 12.0
  });

  it('forecastUrl asks for the night and the following morning', () => {
    expect(forecastUrl('2026-12-31')).toContain('start_date=2026-12-31&end_date=2027-01-01');
  });
});

describe('runColdCheck', () => {
  it('stores a fresh night as NIGHT#date and does not overwrite on a stale fallback', async () => {
    const store = memoryStore();
    const now = () => new Date('2026-12-18T13:30:00Z'); // 19:00 IST
    const fresh = await runColdCheck({ fetchFn: okFetch(fixture), store, now });
    expect(fresh.date).toBe('2026-12-18');
    expect(store.all.get('2026-12-18')?.minTempC).toBe(3);
    const stale = await runColdCheck({ fetchFn: failFetch, store, now });
    expect(stale.stale).toBe(true);
    expect(store.all.get('2026-12-18')?.stale).toBeUndefined();
  });

  it('nightDate: before 09:00 IST it is still last night', () => {
    expect(nightDate(new Date('2026-12-18T20:00:00Z'))).toBe('2026-12-18'); // 01:30 IST on the 19th -> night of the 18th
    expect(nightDate(new Date('2026-12-18T13:30:00Z'))).toBe('2026-12-18'); // 19:00 IST
    expect(nightDate(new Date('2026-12-19T02:00:00Z'))).toBe('2026-12-18'); // 07:30 IST on the 19th -> night of the 18th
    expect(nightDate(new Date('2026-12-19T04:00:00Z'))).toBe('2026-12-19'); // 09:30 IST
  });
});
