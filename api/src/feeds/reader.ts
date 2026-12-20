// Read side of the feed jobs: what the app shows from SACHET, DUSIB occupancy and air quality.
// One GetItem per feed; the stored items hold counts and official text only (see dynamo-store.ts).
import { GetCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { SachetAlert, WeatherNow } from './types.js';

export interface OccupancyCounts { capacity: number | null; dayCount: number | null; nightCount: number | null }
export interface OccupancyView {
  asOf: string | null;
  reporting: number;
  total: number;
  /** Keyed by DUSIB NS code ("001"). null = the shelter did not report (unknown, never 0). */
  byShelter: Record<string, OccupancyCounts | null>;
}
export interface FeedsCurrent {
  alerts: SachetAlert[];
  occupancy: OccupancyView | null;
  air: { aqi: number; asOf: string } | null;
}
export interface FeedReader {
  current(now?: Date): Promise<FeedsCurrent>;
  /** Public live conditions: current weather and air. Absent = the feeds job has not written one yet. */
  conditions?(now?: Date): Promise<LiveConditions>;
}

/** What GET /weather returns. No personal data; every field can be null (unknown, never a made-up number). */
export interface LiveConditions {
  weather: (Omit<WeatherNow, 'source'> & { source: 'open-meteo' }) | null;
  air: { aqi: number; asOf: string } | null;
  /** When this reply was built. */
  at: string;
}

export const EMPTY_FEEDS: FeedsCurrent = { alerts: [], occupancy: null, air: null };

/** Alerts that have not expired yet (the stored item outlives them by up to 6 h). */
export const activeAlerts = (alerts: SachetAlert[], now: Date): SachetAlert[] =>
  alerts.filter((a) => Date.parse(a.expiresAt) > now.getTime());

export function createMemoryFeedReader(data: FeedsCurrent, weather: WeatherNow | null = null): FeedReader {
  return {
    async current(now = new Date()) { return { ...data, alerts: activeAlerts(data.alerts, now) }; },
    async conditions(now = new Date()) { return { weather, air: data.air, at: now.toISOString() }; },
  };
}

export function createDynamoFeedReader(client: DynamoDBDocumentClient, table: string): FeedReader {
  const get = async (PK: string, SK: string) =>
    (await client.send(new GetCommand({ TableName: table, Key: { PK, SK } }))).Item;
  return {
    async conditions(now = new Date()) {
      const [w, air] = await Promise.all([get('FEED#weather', 'CURRENT'), get('FEED#air', 'CURRENT')]);
      const aqi = typeof air?.usAqi === 'number' ? air.usAqi : null;
      return {
        weather: w && typeof w.tempC === 'number'
          ? {
              source: 'open-meteo' as const, time: String(w.time ?? ''), tempC: w.tempC,
              feelsLikeC: typeof w.feelsLikeC === 'number' ? w.feelsLikeC : null,
              humidityPct: typeof w.humidityPct === 'number' ? w.humidityPct : null,
              windKmh: typeof w.windKmh === 'number' ? w.windKmh : null,
              code: typeof w.code === 'number' ? w.code : null,
              isDay: typeof w.isDay === 'boolean' ? w.isDay : null,
              fetchedAt: String(w.fetchedAt ?? ''),
            }
          : null,
        air: air && aqi !== null ? { aqi, asOf: String(air.time ?? air.fetchedAt ?? '') } : null,
        at: now.toISOString(),
      };
    },
    async current(now = new Date()) {
      const [sachet, occ, air] = await Promise.all([get('FEED#sachet', 'CURRENT'), get('FEED#occupancy', 'META'), get('FEED#air', 'CURRENT')]);
      const aqi = typeof air?.usAqi === 'number' ? air.usAqi : null;
      return {
        alerts: activeAlerts((sachet?.alerts as SachetAlert[] | undefined) ?? [], now),
        occupancy: occ
          ? {
              asOf: (occ.asOf as string | null) ?? null,
              reporting: Number(occ.reportingOnLastDate ?? 0),
              total: Number(occ.shelters ?? 0),
              byShelter: (occ.byShelter as OccupancyView['byShelter'] | undefined) ?? {},
            }
          : null,
        air: air && aqi !== null ? { aqi, asOf: String(air.time ?? air.fetchedAt ?? '') } : null,
      };
    },
  };
}
