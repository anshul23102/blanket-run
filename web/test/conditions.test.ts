import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ageMinutes, agoWords, aqiWords, skyWords, STALE_MIN, type ConditionsReply } from '../src/lib/conditions';
import { LiveConditionsView } from '../src/components/shell/LiveConditions';

const NOW = Date.parse('2026-12-20T06:40:00.000Z');
const reply = (fetchedAt: string, over: Partial<ConditionsReply['weather'] & object> = {}): ConditionsReply => ({
  weather: { source: 'open-meteo', time: 't', tempC: 11.4, feelsLikeC: 9.8, humidityPct: 87, windKmh: 6.2, code: 45, isDay: true, fetchedAt, ...over },
  air: { aqi: 164, asOf: 'a' },
  at: fetchedAt,
});
const html = (c: ConditionsReply | null, o: { demo?: boolean; both?: boolean; lang?: 'hi' | 'en' } = {}) =>
  renderToStaticMarkup(createElement(LiveConditionsView, { c, demo: o.demo ?? false, now: NOW, lang: o.lang ?? 'en', other: o.lang === 'hi' ? 'en' : 'hi', both: o.both ?? false }));

describe('live conditions lib', () => {
  it('ages and words', () => {
    expect(ageMinutes('2026-12-20T06:30:00.000Z', NOW)).toBe(10);
    expect(ageMinutes('garbage', NOW)).toBeNull();
    expect(agoWords(1).en).toBe('just now');
    expect(agoWords(10).en).toBe('10 min ago');
    expect(agoWords(120).en).toBe('2 h ago');
    expect(skyWords(45)?.en).toBe('Fog');
    expect(skyWords(null)).toBeNull();
    expect(skyWords(1234)).toBeNull();
    expect(aqiWords(164).en).toBe('Unhealthy');
    expect(aqiWords(80).en).toBe('OK');
  });
});

describe('LiveConditionsView', () => {
  it('shows the live reading with its source and age, in one language', () => {
    const h = html(reply('2026-12-20T06:30:00.000Z'));
    expect(h).toContain('11.4°C');
    expect(h).toContain('feels like 9.8°C');
    expect(h).toContain('Fog');
    expect(h).toContain('AQI 164');
    expect(h).toContain('Open-Meteo');
    expect(h).toContain('10 min ago');
    expect(h).toContain('data-stale="false"');
    expect(h).not.toContain('दिल्ली');
  });
  it('shows both languages when asked', () => {
    const h = html(reply('2026-12-20T06:30:00.000Z'), { both: true });
    expect(h).toContain('Delhi now');
    expect(h).toContain('दिल्ली अभी');
  });
  it('marks an old reading old instead of current', () => {
    const old = new Date(NOW - (STALE_MIN + 15) * 60_000).toISOString();
    const h = html(reply(old));
    expect(h).toContain('data-stale="true"');
    expect(h).toContain('old, no fresh reading');
  });
  it('labels the demo reading as simulated and never as Open-Meteo', () => {
    const h = html(reply(new Date(NOW).toISOString()), { demo: true });
    expect(h).toContain('Simulated / Demo');
    expect(h).toContain('data-simulated="true"');
    expect(h).not.toContain('Open-Meteo');
  });
  it('shows nothing when there is no reading, and skips unknown fields', () => {
    expect(html(null)).toBe('');
    expect(html({ weather: null, air: null, at: 'x' })).toBe('');
    const h = html(reply('2026-12-20T06:30:00.000Z', { feelsLikeC: null, humidityPct: null, windKmh: null, code: null }));
    expect(h).toContain('11.4°C');
    expect(h).not.toContain('feels like');
    expect(h).not.toContain('humidity');
  });
});
