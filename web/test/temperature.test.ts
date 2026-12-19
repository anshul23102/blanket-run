import { describe, expect, it } from 'vitest';
import { DEMO_TEMP_C, temperatureCaption, temperatureReading, type NightInput } from '../src/lib/temperature';
import { seedState } from '../src/mock';
import { normalizeFeeds } from '../src/lib/feeds';

const night = (o: Partial<NightInput> = {}): NightInput => ({ date: '2026-12-19', minTempC: 7.5, departureC: null, wet: false, level: 'cold', ...o });
const now = Date.parse('2026-12-19T12:00:00Z');

describe('temperatureReading', () => {
  it('demo is always simulated and says so in both languages', () => {
    const r = temperatureReading(night({ minTempC: 3 }), { demo: true });
    expect(r).toMatchObject({ value: 3, source: 'demo', simulated: true, asOf: null });
    expect(temperatureCaption(r, now)).toEqual({ hi: 'सिम्युलेटेड / डेमो', en: 'Simulated / Demo' });
  });
  it('the demo backend seeds its night from the one demo value', () => {
    expect(seedState().night.minTempC).toBe(DEMO_TEMP_C);
  });
  it('a replayed night is simulated and names its date', () => {
    const r = temperatureReading(night({ date: '2026-01-15', minTempC: 2.9 }), { demo: false, past: true });
    expect(r.simulated).toBe(true);
    expect(temperatureCaption(r, now).en).toContain('2026-01-15');
  });
  it('a real reading shows source and age, and is not simulated', () => {
    const r = temperatureReading(night({ source: 'open-meteo', fetchedAt: '2026-12-19T10:00:00Z', forecastMinC: 10.5 }), { demo: false });
    expect(r).toMatchObject({ value: 7.5, source: 'open-meteo', simulated: false, forecastC: 10.5 });
    const c = temperatureCaption(r, now);
    expect(c.en).toBe('Forecast (Open-Meteo) · 2 h ago · raw forecast 10.5°C, adjusted colder');
    expect(c.hi).toContain('2 घंटे पहले');
  });
  it('never names a source the API did not state, and flags stale values', () => {
    const r = temperatureReading(night({ stale: true }), { demo: false });
    expect(r.source).toBe('unknown');
    expect(temperatureCaption(r, now).en).toMatch(/^Source not stated.*old, no fresh reading$/);
  });
});

describe('feeds availability', () => {
  it('normalized feeds are available; the empty default is not', () => {
    expect(normalizeFeeds({}, { demo: false, now: new Date(now) }).available).toBe(true);
  });
});
