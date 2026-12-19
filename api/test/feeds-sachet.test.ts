import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseFeedIndex, parseCap, activeAlerts, alertImpact, applyImpact, fetchSachet, FEED_URL } from '../src/feeds/sachet.js';
import type { TextFetch } from '../src/feeds/types.js';

const fx = (n: string) => readFileSync(new URL(`./fixtures/feeds/${n}`, import.meta.url), 'utf8');
const feed = fx('sachet-delhi-feed.html');
const fog = fx('cap-1794187147049022.xml');
const rain = fx('cap-1793329086594022.xml');

describe('SACHET feed index (HTML-wrapped)', () => {
  const items = parseFeedIndex(feed);
  it('extracts every alert link with its identifier, text and date', () => {
    expect(items).toHaveLength(10);
    expect(items[0]).toMatchObject({
      identifier: '1794187202763022',
      url: 'https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile?identifier=1794187202763022',
      published: '2026-11-09T01:20:05.000Z',
    });
    expect(items[0]!.headline).toMatch(/^Dense Fog is very likely/);
  });
  it('keeps Hindi headlines intact', () => {
    expect(items.some((i) => i.headline.startsWith('अधिकांश स्थानों पर'))).toBe(true);
  });
  it('returns [] for garbage', () => {
    expect(parseFeedIndex('<html>maintenance</html>')).toEqual([]);
  });
});

describe('CAP 1.2 parser', () => {
  it('parses a single-language alert', () => {
    const a = parseCap(fog)!;
    expect(a).toMatchObject({
      id: '1794187147049022', sender: 'IMD-New-Delhi', event: 'Very Dense Fog', severity: 'Extreme', urgency: 'Immediate',
      sent: '2026-11-09T06:48:46+05:30', expiresAt: '2026-11-09T09:00:00+05:30',
    });
    expect(a.districts).toEqual(['Central', 'East', 'New Delhi', 'North', 'North East', 'Shahdara', 'South', 'South East']);
    expect(a.headline.en).toMatch(/^Very Dense Fog is very likely/);
    expect(a.sourceUrl).toBe('https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile?identifier=1794187147049022');
  });
  it('parses a bilingual alert (Hindi + English info blocks) and takes districts from areaDesc', () => {
    const a = parseCap(rain)!;
    expect(a.id).toBe('1793329086594022');
    expect(a.headline.hi).toMatch(/^अधिकांश स्थानों/);
    expect(a.headline.en).toMatch(/^Light to moderate rain/);
    expect(a.districts).toContain('South West');
    expect(a.districts).not.toContain('districts of Delhi');
    expect(a.districts).toHaveLength(11);
  });
  it('returns null for non-CAP input and for cancelled/test alerts', () => {
    expect(parseCap('<html/>')).toBeNull();
    expect(parseCap(fog.replace('<cap:status>Actual', '<cap:status>Test'))).toBeNull();
    expect(parseCap(fog.replace('<cap:msgType>Update', '<cap:msgType>Cancel'))).toBeNull();
  });
});

describe('active alerts and their effect on the night', () => {
  const fogA = parseCap(fog)!;
  const rainA = parseCap(rain)!;
  it('drops expired alerts', () => {
    const during = new Date('2026-11-09T02:00:00Z'); // 07:30 IST, fog expires 09:00 IST
    expect(activeAlerts([fogA, rainA], during).map((a) => a.id)).toEqual([fogA.id]);
    expect(activeAlerts([fogA], new Date('2026-11-09T05:00:00Z'))).toEqual([]);
  });
  it('dense fog -> at least "cold"; rain -> wet; cold wave -> cold_wave; severe -> severe', () => {
    expect(alertImpact([fogA])).toEqual({ minLevel: 'cold', wet: false, fog: true });
    expect(alertImpact([rainA])).toEqual({ minLevel: 'cold', wet: true, fog: false });
    const cw = { ...fogA, event: 'Cold Wave' };
    expect(alertImpact([cw]).minLevel).toBe('cold_wave');
    expect(alertImpact([{ ...fogA, event: 'Severe Cold Wave' }]).minLevel).toBe('severe_cold_wave');
    expect(alertImpact([{ ...fogA, event: 'Cold Day' }]).minLevel).toBe('cold');
    expect(alertImpact([{ ...fogA, event: 'Heat Wave' }])).toEqual({ minLevel: null, wet: false, fog: false });
    expect(alertImpact([])).toEqual({ minLevel: null, wet: false, fog: false });
  });
  it('applyImpact only ever raises the level', () => {
    const night = { date: '2026-12-19', minTempC: 5, departureC: null, wet: false, level: 'cold' as const };
    expect(applyImpact(night, { minLevel: 'cold_wave', wet: true, fog: false })).toMatchObject({ level: 'cold_wave', wet: true });
    expect(applyImpact({ ...night, level: 'severe_cold_wave' }, { minLevel: 'cold', wet: false, fog: false }).level).toBe('severe_cold_wave');
    expect(applyImpact({ ...night, wet: true }, { minLevel: null, wet: false, fog: false }).wet).toBe(true);
  });
});

describe('fetchSachet (GET only, injected fetch)', () => {
  const now = new Date('2026-11-09T02:00:00Z');
  function fakeFetch() {
    const calls: Array<{ url: string; method?: string }> = [];
    const f: TextFetch = async (url, init) => {
      calls.push({ url, method: init?.method });
      if (url === FEED_URL) return { ok: true, status: 200, text: async () => feed };
      if (url.endsWith('1794187147049022')) return { ok: true, status: 200, text: async () => fog };
      if (url.endsWith('1793329086594022')) return { ok: true, status: 200, text: async () => rain };
      return { ok: false, status: 404, text: async () => '' };
    };
    return { f, calls };
  }
  it('uses GET, fetches the recent CAP files, and returns only active alerts', async () => {
    const { f, calls } = fakeFetch();
    const r = await fetchSachet(f, { now, maxItems: 10 });
    expect(calls.every((c) => c.method === 'GET')).toBe(true);
    expect(r.alerts.map((a) => a.id)).toEqual(['1794187147049022']);
    expect(r.failed).toBeGreaterThan(0); // the 404s are counted, not thrown
  });
  it('throws when the feed itself is unreachable', async () => {
    const f: TextFetch = async () => ({ ok: false, status: 403, text: async () => 'forbidden' });
    await expect(fetchSachet(f, { now })).rejects.toThrow(/403/);
  });
  it('throws when the feed index parses to nothing (page changed)', async () => {
    const f: TextFetch = async () => ({ ok: true, status: 200, text: async () => '<html>new layout</html>' });
    await expect(fetchSachet(f, { now })).rejects.toThrow(/no items/);
  });
});
