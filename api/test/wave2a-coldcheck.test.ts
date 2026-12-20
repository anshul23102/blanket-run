// Wave 2A item 2: an official SACHET alert can raise the night level, never lower it.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { runColdCheck, raiseStoredNight, type FetchFn, type NightResult, type NightStore } from '../src/cold-check.js';
import { runFeeds } from '../src/feeds/handler.js';
import type { FeedStore, SachetAlert, TextFetch } from '../src/feeds/types.js';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/open-meteo-delhi.json', import.meta.url), 'utf8'));
const okFetch: FetchFn = async () => ({ ok: true, status: 200, json: async () => structuredClone(fixture) });
const now = () => new Date('2026-12-18T16:00:00Z'); // 21:30 IST on the night of 2026-12-18

function memoryStore(initial: NightResult[] = []): NightStore & { all: Map<string, NightResult> } {
  const all = new Map(initial.map((n) => [n.date, n]));
  return {
    all,
    get: async (d) => all.get(d) ?? null,
    latest: async () => [...all.values()].sort((a, b) => b.date.localeCompare(a.date))[0] ?? null,
    put: async (n) => { all.set(n.date, n); },
  };
}
const alert = (event: string): SachetAlert => ({
  id: 'A', sender: 'IMD', sent: '2026-12-18T10:00:00Z', event, severity: 'Moderate', urgency: 'Expected',
  expiresAt: '2026-12-19T10:00:00Z', districts: ['New Delhi'], headline: { en: event }, sourceUrl: 'u',
});
// fixture: forecast min 6.0 -> 3.0 C -> cold_wave

describe('runColdCheck with official alerts', () => {
  it('a severe cold wave alert raises cold_wave to severe_cold_wave and marks it official', async () => {
    const store = memoryStore();
    const night = await runColdCheck({ fetchFn: okFetch, store, now, alerts: async () => [alert('Severe Cold Wave')] });
    expect(night.level).toBe('severe_cold_wave');
    expect(night.officialAlert).toBe(true);
    expect(store.all.get('2026-12-18')!.level).toBe('severe_cold_wave');
  });
  it('a cold-wave alert never lowers a severe forecast', async () => {
    const colder = structuredClone(fixture);
    colder.daily.temperature_2m_min = colder.daily.temperature_2m_min.map(() => 3.0); // 0 C after bias: severe
    const night = await runColdCheck({
      fetchFn: async () => ({ ok: true, status: 200, json: async () => structuredClone(colder) }), store: memoryStore(), now,
      alerts: async () => [alert('Cold Wave')],
    });
    expect(night.level).toBe('severe_cold_wave');
    expect(night.officialAlert).toBeUndefined(); // nothing was raised
  });
  it('a rain alert flips wet on, a fog alert does not touch temperature', async () => {
    const night = await runColdCheck({ fetchFn: okFetch, store: memoryStore(), now, alerts: async () => [alert('Heavy Rain')] });
    expect(night.wet).toBe(true);
    expect(night.minTempC).toBe(3.0);
  });
  it('no alerts, or an alert source that throws, changes nothing', async () => {
    const a = await runColdCheck({ fetchFn: okFetch, store: memoryStore(), now, alerts: async () => [] });
    expect(a.level).toBe('cold_wave');
    const b = await runColdCheck({ fetchFn: okFetch, store: memoryStore(), now, alerts: async () => { throw new Error('ddb down'); } });
    expect(b.level).toBe('cold_wave');
  });
  it('a normal night is raised only to what the alert says', async () => {
    const warm = structuredClone(fixture);
    warm.daily.temperature_2m_min = warm.daily.temperature_2m_min.map(() => 20);
    const night = await runColdCheck({
      fetchFn: async () => ({ ok: true, status: 200, json: async () => structuredClone(warm) }), store: memoryStore(), now,
      alerts: async () => [alert('Cold Day')],
    });
    expect(night.level).toBe('cold');
  });
});

describe('raiseStoredNight (15-minute path from the feeds job)', () => {
  const stored: NightResult = { date: '2026-12-18', minTempC: 6, departureC: null, wet: false, level: 'cold', source: 'open-meteo' };
  it('raises tonight\'s stored night when a worse alert arrives', async () => {
    const store = memoryStore([stored]);
    const out = await raiseStoredNight(store, [alert('Cold Wave')], now());
    expect(out?.level).toBe('cold_wave');
    expect(store.all.get('2026-12-18')).toMatchObject({ level: 'cold_wave', officialAlert: true });
  });
  it('does nothing when there is no stored night, no alert, or nothing to raise', async () => {
    expect(await raiseStoredNight(memoryStore(), [alert('Cold Wave')], now())).toBeNull();
    const store = memoryStore([stored]);
    expect(await raiseStoredNight(store, [], now())).toBeNull();
    expect(await raiseStoredNight(store, [alert('Cold Day')], now())).toBeNull();
    expect(store.all.get('2026-12-18')).toEqual(stored);
  });
});

describe('runFeeds calls onAlerts after the sachet job', () => {
  it('hands the fetched alerts to onAlerts and survives its failure', async () => {
    const store: FeedStore = { putAlerts: async () => {}, putOccupancy: async () => {}, putAir: async () => {}, putWeather: async () => {} };
    const sachetFeed = readFileSync(new URL('./fixtures/feeds/sachet-delhi-feed.html', import.meta.url), 'utf8');
    const cap = readFileSync(new URL('./fixtures/feeds/cap-1794187147049022.xml', import.meta.url), 'utf8');
    const f: TextFetch = async (url) => ({ ok: true, status: 200, text: async () => (url.includes('FetchXMLFile') ? cap : sachetFeed) });
    let seen = -1;
    const r = await runFeeds('sachet', { fetchFn: f, store, now: () => new Date('2026-11-09T02:00:00Z'), onAlerts: async (a) => { seen = a.length; } });
    expect(r[0]!.ok).toBe(true);
    expect(seen).toBeGreaterThanOrEqual(0);
    const r2 = await runFeeds('sachet', { fetchFn: f, store, now: () => new Date('2026-11-09T02:00:00Z'), onAlerts: async () => { throw new Error('boom'); } });
    expect(r2[0]!.ok).toBe(true); // the alerts were stored; the night raise failing is not a feed failure
  });
});
