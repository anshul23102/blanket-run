// Read side of the feed jobs: what the app shows from SACHET, DUSIB occupancy and air quality.
// One GetItem per feed; the stored items hold counts and official text only (see dynamo-store.ts).
import { GetCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { SachetAlert } from './types.js';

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
export interface FeedReader { current(now?: Date): Promise<FeedsCurrent> }

export const EMPTY_FEEDS: FeedsCurrent = { alerts: [], occupancy: null, air: null };

/** Alerts that have not expired yet (the stored item outlives them by up to 6 h). */
export const activeAlerts = (alerts: SachetAlert[], now: Date): SachetAlert[] =>
  alerts.filter((a) => Date.parse(a.expiresAt) > now.getTime());

export function createMemoryFeedReader(data: FeedsCurrent): FeedReader {
  return { async current(now = new Date()) { return { ...data, alerts: activeAlerts(data.alerts, now) }; } };
}

export function createDynamoFeedReader(client: DynamoDBDocumentClient, table: string): FeedReader {
  const get = async (PK: string, SK: string) =>
    (await client.send(new GetCommand({ TableName: table, Key: { PK, SK } }))).Item;
  return {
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
