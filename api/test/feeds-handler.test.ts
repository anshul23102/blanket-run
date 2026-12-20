import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { GetCommand } from '@aws-sdk/lib-dynamodb';
import { runFeeds } from '../src/feeds/handler.js';
import { createDynamoFeedStore } from '../src/feeds/dynamo-store.js';
import { FEED_URL } from '../src/feeds/sachet.js';
import { OCCUPANCY_URL, parseOccupancy } from '../src/feeds/dusib-occupancy.js';
import { airQualityUrl } from '../src/feeds/air-quality.js';
import type { AirQuality, FeedStore, OccupancySnapshot, SachetAlert, TextFetch, WeatherNow } from '../src/feeds/types.js';
import { weatherUrl } from '../src/feeds/weather.js';
import { client } from './helpers.js';
import { TABLE_NAME } from '../src/table.js';

const fx = (n: string) => readFileSync(new URL(`./fixtures/feeds/${n}`, import.meta.url), 'utf8');
const now = () => new Date('2026-11-09T02:00:00Z');

function memStore() {
  const s = { alerts: null as SachetAlert[] | null, occ: null as OccupancySnapshot | null, air: null as AirQuality | null, weather: null as WeatherNow | null };
  const store: FeedStore = {
    putAlerts: async (a) => { s.alerts = a; },
    putOccupancy: async (o) => { s.occ = o; },
    putAir: async (a) => { s.air = a; },
    putWeather: async (w) => { s.weather = w; },
  };
  return { s, store };
}
const routes: Record<string, string> = {
  [FEED_URL]: fx('sachet-delhi-feed.html'),
  [OCCUPANCY_URL]: fx('dusib-occupancy.html'),
  [airQualityUrl()]: fx('air-quality.json'),
  [weatherUrl()]: fx('weather-current.json'),
  'https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile?identifier=1794187147049022': fx('cap-1794187147049022.xml'),
};
const fetchFn: TextFetch = async (url) => (url in routes ? { ok: true, status: 200, text: async () => routes[url]! } : { ok: false, status: 404, text: async () => '' });

describe('runFeeds', () => {
  it('runs every job and writes through the injected store', async () => {
    const { s, store } = memStore();
    const r = await runFeeds('all', { fetchFn, store, now });
    expect(r).toEqual([{ job: 'sachet', ok: true, count: 1 }, { job: 'occupancy', ok: true, count: 4 }, { job: 'air', ok: true, count: 1 }, { job: 'weather', ok: true, count: 1 }]);
    expect(s.weather!.tempC).toBe(11.4);
    expect(s.alerts![0]!.event).toBe('Very Dense Fog');
    expect(s.occ!.shelters).toHaveLength(4);
    expect(s.air!.usAqi).toBe(164);
  });
  it('one failing feed does not block the others', async () => {
    const { s, store } = memStore();
    const broken: TextFetch = (u, i) => (u === OCCUPANCY_URL ? Promise.resolve({ ok: false, status: 503, text: async () => '' }) : fetchFn(u, i));
    const r = await runFeeds('all', { fetchFn: broken, store, now });
    expect(r.map((x) => x.ok)).toEqual([true, false, true, true]);
    expect(r[1]!.error).toMatch(/503/);
    expect(s.air).not.toBeNull();
    expect(s.occ).toBeNull();
  });
  it('can run a single job', async () => {
    const { store } = memStore();
    expect(await runFeeds('air', { fetchFn, store, now })).toHaveLength(1);
  });
});

describe('createDynamoFeedStore (DynamoDB Local)', () => {
  it('stores alerts, air and per-shelter occupancy without any contact data', async () => {
    const store = createDynamoFeedStore(client, TABLE_NAME);
    const snap = parseOccupancy(fx('dusib-occupancy.html'), '2026-12-19T05:00:00.000Z');
    await store.putOccupancy(snap);
    await store.putAir({ source: 'open-meteo', time: 't', pm25: 1, pm10: 2, usAqi: 3, fetchedAt: 'f' });
    await store.putAlerts([], 'f');
    const got = await client.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: 'OCC#S003', SK: 'LATEST' } }));
    expect(got.Item).toMatchObject({ shelterId: 'S003', capacity: 60 });
    const { ttl, ...rest } = got.Item!; // ttl is an epoch-seconds number
    expect(ttl).toBeGreaterThan(0);
    expect(JSON.stringify(rest)).not.toMatch(/\d{10}|Example|@/);
    const meta = await client.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: 'FEED#occupancy', SK: 'META' } }));
    expect(meta.Item).toMatchObject({ shelters: 4, source: 'DUSIB' });
    const none = await client.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: 'OCC#S058', SK: 'LATEST' } }));
    expect(none.Item!.latest).toBeNull(); // unknown stays null
  });
});
