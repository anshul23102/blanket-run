// Hourly cold-night check (EventBridge Scheduler cron -> this Lambda).
//
// Source: Open-Meteo forecast for Delhi (28.58 N, 77.20 E, near Safdarjung), no key needed:
//   daily temperature_2m_min, precipitation_sum, weather_code; timezone Asia/Kolkata.
//
// "The night of <date>" runs from that evening to the next morning, so its minimum is the daily
// minimum of <date + 1> (the early-morning low; this is also how IMD reports the minimum).
//
// ASSUMPTION (documented, see research/03-language-money-city.md): Open-Meteo runs about 3 C warm
// for Delhi's coldest nights (its reanalysis gave 7.0 C for 16 Dec 2024 when ground reports had
// about 4.2 C). We correct for it:  minTempC = forecastMin - WARM_BIAS_C  (WARM_BIAS_C = 3).
// This errs on the side of calling a night colder, which is the safe direction for relief.
//
// wet = precipitation_sum on <date> (the 24 h before the night) > 0.5 mm, or fog (WMO weather
//       code 45/48) on <date> or the following morning.
// level = coldLevel(minTempC, null) with IMD plains rules (departure from normal is unknown here).
//
// An official SACHET alert (api/src/feeds/sachet.ts alertImpact/applyImpact) can raise the level (and wet),
// never lower it. The raised night is marked officialAlert:true. The feeds job also raises tonight's stored
// night right after each 15-minute SACHET poll (raiseStoredNight), so the app does not wait for the hourly run.
//
// If the fetch fails or the response is malformed, the last stored night is returned with
// stale:true (that date if stored, else the most recent). The result is stored as NIGHT#<date>.
import type { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { GetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import type { ColdNight } from '../../core/src/types.js';
import { coldLevel } from '../../core/src/cold.js';
import { alertImpact, applyImpact } from './feeds/sachet.js';
import type { SachetAlert } from './feeds/types.js';

export const DELHI = { lat: 28.58, lon: 77.2 } as const;
export const WARM_BIAS_C = 3;
export const WET_PRECIP_MM = 0.5;
const FOG_CODES = new Set([45, 48]);

export type NightResult = ColdNight & { stale?: boolean; source: 'open-meteo'; forecastMinC?: number; fetchedAt?: string; officialAlert?: boolean };

export type FetchFn = (url: string, init?: { signal?: AbortSignal }) =>
  Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export interface NightStore {
  get(date: string): Promise<NightResult | null>;
  latest(): Promise<NightResult | null>;
  put(night: NightResult): Promise<void>;
}

export class NightUnavailable extends Error { override name = 'NightUnavailable'; }

const round1 = (n: number) => Math.round(n * 10) / 10;
const addDays = (date: string, d: number) => new Date(Date.parse(`${date}T00:00:00Z`) + d * 86_400_000).toISOString().slice(0, 10);

export function forecastUrl(date: string): string {
  const q = new URLSearchParams({
    latitude: String(DELHI.lat), longitude: String(DELHI.lon),
    daily: 'temperature_2m_min,precipitation_sum,weather_code',
    timezone: 'Asia/Kolkata',
    start_date: date, end_date: addDays(date, 1),
  });
  return `https://api.open-meteo.com/v1/forecast?${q}`;
}

/** The IST date whose night it is now: before 09:00 IST it is still last night. */
export function nightDate(now: Date): string {
  const ist = new Date(now.getTime() + 330 * 60_000);
  if (ist.getUTCHours() < 9) ist.setUTCDate(ist.getUTCDate() - 1);
  return ist.toISOString().slice(0, 10);
}

interface Daily { time: string[]; temperature_2m_min: Array<number | null>; precipitation_sum?: Array<number | null>; weather_code?: Array<number | null> }

/** Pure: Open-Meteo JSON -> ColdNight for the night of `date`. Throws on missing data. */
export function parseForecast(date: string, body: unknown, fetchedAt = new Date()): NightResult {
  const daily = (body as { daily?: Daily })?.daily;
  if (!daily || !Array.isArray(daily.time) || !Array.isArray(daily.temperature_2m_min)) throw new Error('open-meteo: no daily data');
  const at = (d: string) => daily.time.indexOf(d);
  const iDay = at(date);
  const iMorning = at(addDays(date, 1));
  const num = (arr: Array<number | null> | undefined, i: number) =>
    (i >= 0 && arr && typeof arr[i] === 'number' && Number.isFinite(arr[i]) ? (arr[i] as number) : null);

  const forecastMin = num(daily.temperature_2m_min, iMorning) ?? num(daily.temperature_2m_min, iDay);
  if (forecastMin === null) throw new Error(`open-meteo: no minimum for ${date}`);
  const minTempC = round1(forecastMin - WARM_BIAS_C);
  const precip = num(daily.precipitation_sum, iDay) ?? 0;
  const fog = [iDay, iMorning].some((i) => FOG_CODES.has(num(daily.weather_code, i) ?? -1));
  const wet = precip > WET_PRECIP_MM || fog;
  return {
    date, minTempC, departureC: null, wet, level: coldLevel(minTempC, null),
    source: 'open-meteo', forecastMinC: forecastMin, fetchedAt: fetchedAt.toISOString(),
  };
}

/**
 * Fetches tonight's forecast and turns it into a ColdNight. On a network/HTTP/parse error it
 * returns the last stored night with stale:true (throws NightUnavailable if nothing is stored).
 */
export async function fetchNight(date: string, fetchFn: FetchFn, store?: Pick<NightStore, 'get' | 'latest'>): Promise<NightResult> {
  try {
    const res = await fetchFn(forecastUrl(date), { signal: AbortSignal.timeout(8_000) });
    if (!res.ok) throw new Error(`open-meteo HTTP ${res.status}`);
    return parseForecast(date, await res.json());
  } catch (e) {
    const last = store ? ((await store.get(date)) ?? (await store.latest())) : null;
    if (!last) throw new NightUnavailable(`no forecast and no stored night: ${(e as Error).message}`);
    return { ...last, stale: true };
  }
}

/** DynamoDB store: NIGHT#<date> / META, GSI1PK NIGHTS / GSI1SK <date> for "latest". */
export function createNightStore(client: DynamoDBDocumentClient, table: string): NightStore {
  const key = (date: string) => ({ PK: `NIGHT#${date}`, SK: 'META' });
  const clean = (r: Record<string, unknown>): NightResult => {
    const { PK: _p, SK: _s, GSI1PK: _g, GSI1SK: _h, entity: _e, ttl: _t, ...rest } = r;
    return rest as unknown as NightResult;
  };
  return {
    async get(date) {
      const r = await client.send(new GetCommand({ TableName: table, Key: key(date) }));
      return r.Item ? clean(r.Item) : null;
    },
    async latest() {
      const r = await client.send(new QueryCommand({
        TableName: table, IndexName: 'GSI1', KeyConditionExpression: 'GSI1PK = :p',
        ExpressionAttributeValues: { ':p': 'NIGHTS' }, ScanIndexForward: false, Limit: 1,
      }));
      return r.Items?.[0] ? clean(r.Items[0]) : null;
    },
    async put(night) {
      const { stale: _stale, ...data } = night;
      await client.send(new PutCommand({
        TableName: table,
        Item: { ...key(night.date), GSI1PK: 'NIGHTS', GSI1SK: night.date, entity: 'night', ...data },
      }));
    },
  };
}

/** Raises `night` with the official alerts; marks officialAlert only when something actually went up. */
export function withOfficialAlerts<T extends NightResult>(night: T, alerts: SachetAlert[]): T {
  const raised = applyImpact(night, alertImpact(alerts));
  return raised.level !== night.level || raised.wet !== night.wet ? { ...raised, officialAlert: true } : night;
}

/**
 * After a SACHET poll: raise tonight's stored night if an alert says it is worse. Returns the new night,
 * or null when there was nothing stored or nothing to raise. Never lowers.
 */
export async function raiseStoredNight(store: NightStore, alerts: SachetAlert[], now: Date): Promise<NightResult | null> {
  const stored = await store.get(nightDate(now));
  if (!stored) return null;
  const raised = withOfficialAlerts(stored, alerts);
  if (raised === stored) return null;
  await store.put(raised);
  return raised;
}

export interface ColdCheckDeps {
  fetchFn: FetchFn;
  store: NightStore;
  now?: () => Date;
  /** Current official alerts. A failure here never blocks the forecast. */
  alerts?: () => Promise<SachetAlert[]>;
}

/** Hourly job: fetch, raise by official alerts, store when fresh, return the night. */
export async function runColdCheck(deps: ColdCheckDeps): Promise<NightResult> {
  const date = nightDate((deps.now ?? (() => new Date()))());
  let night = await fetchNight(date, deps.fetchFn, deps.store);
  if (!night.stale) {
    if (deps.alerts) {
      try { night = withOfficialAlerts(night, await deps.alerts()); } catch { /* the forecast alone is still right */ }
    }
    await deps.store.put(night);
  }
  return night;
}

interface LambdaParts {
  store: NightStore;
  feeds: import('./feeds/reader.js').FeedReader;
  snapshot: (night: NightResult, now: Date) => Promise<boolean>;
}
let lambdaParts: Promise<LambdaParts> | undefined;

/** Lambda entry for the hourly Scheduler cron: weather + official alerts, then the hourly unmet-need snapshot. */
export async function handler() {
  lambdaParts ??= (async (): Promise<LambdaParts> => {
    const [{ makeDocClient, TABLE_NAME }, { createDynamoFeedReader }, { createRepo }, { createDynamoClusterStore }, { runHourlySnapshot, writeSnapshot }, shelters] = await Promise.all([
      import('./table.js'), import('./feeds/reader.js'), import('./repo.js'), import('./cluster-store.js'), import('./snapshot.js'),
      import('../../data/shelters.json', { with: { type: 'json' } }).then((m) => m.default as import('../../core/src/types.js').Shelter[]),
    ]);
    const client = makeDocClient();
    const repo = createRepo(client, TABLE_NAME);
    const clusters = createDynamoClusterStore(client, TABLE_NAME);
    return {
      store: createNightStore(client, TABLE_NAME),
      feeds: createDynamoFeedReader(client, TABLE_NAME),
      snapshot: (night, now) => runHourlySnapshot({ repo, shelters, clusters, night, now, write: (s) => writeSnapshot(client, TABLE_NAME, s) }),
    };
  })().catch((e) => { lambdaParts = undefined; throw e; }); // a failed start is retried, not cached
  const parts = await lambdaParts;
  const night = await runColdCheck({
    fetchFn: globalThis.fetch as unknown as FetchFn, store: parts.store,
    alerts: async () => (await parts.feeds.current()).alerts,
  });
  await parts.snapshot(night, new Date()); // never throws; a failed snapshot is only a gap in the history
  return night;
}
