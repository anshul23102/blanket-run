// DynamoDB implementation of FeedStore. Uses the shared single table but only its own key prefixes
// (FEED#..., OCC#...) so it never touches repo.ts entities. Counts and official text only, no personal data.
//
//   FEED#sachet / CURRENT      the active official alerts
//   FEED#air / CURRENT         latest air-quality reading
//   FEED#occupancy / META      asOf, fetchedAt, reporting counts, byShelter {nsCode: {capacity, dayCount, nightCount} | null}
//   OCC#S001 / LATEST          one per shelter: capacity and latest day/night count (null = unknown)
import { BatchWriteCommand, PutCommand, type BatchWriteCommandOutput, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { AirQuality, FeedStore, OccupancySnapshot, SachetAlert, WeatherNow } from './types.js';

const HOUR = 3600;
const ttlIn = (seconds: number, now = Date.now()) => Math.floor(now / 1000) + seconds;

export function createDynamoFeedStore(client: DynamoDBDocumentClient, table: string): FeedStore {
  const put = (Item: Record<string, unknown>) => client.send(new PutCommand({ TableName: table, Item }));
  return {
    async putAlerts(alerts: SachetAlert[], fetchedAt: string) {
      await put({ PK: 'FEED#sachet', SK: 'CURRENT', entity: 'feed', alerts, fetchedAt, ttl: ttlIn(6 * HOUR) });
    },
    async putAir(air: AirQuality) {
      await put({ PK: 'FEED#air', SK: 'CURRENT', entity: 'feed', ...air, ttl: ttlIn(6 * HOUR) });
    },
    async putWeather(w: WeatherNow) {
      await put({ PK: 'FEED#weather', SK: 'CURRENT', entity: 'feed', ...w, ttl: ttlIn(3 * HOUR) });
    },
    async putOccupancy(s: OccupancySnapshot) {
      const lastDate = s.shelters.flatMap((x) => x.nights.map((n) => n.date)).sort().pop() ?? null;
      const reporting = s.shelters.filter((x) => x.latest?.date === lastDate).length;
      // Compact per-shelter view for GET /feeds/current (one GetItem instead of 237): null = did not report.
      const byShelter = Object.fromEntries(s.shelters.map((x) => [
        x.nsCode, x.latest ? { capacity: x.capacity, dayCount: x.latest.day, nightCount: x.latest.night } : null,
      ]));
      await put({
        PK: 'FEED#occupancy', SK: 'META', entity: 'feed', source: s.source, sourceUrl: s.sourceUrl, asOf: s.asOf,
        fetchedAt: s.fetchedAt, shelters: s.shelters.length, lastDate, reportingOnLastDate: reporting, byShelter, ttl: ttlIn(48 * HOUR),
      });
      for (let i = 0; i < s.shelters.length; i += 25) {
        const chunk = s.shelters.slice(i, i + 25).map((x) => ({
          PutRequest: {
            Item: {
              PK: `OCC#${x.shelterId}`, SK: 'LATEST', entity: 'occupancy', shelterId: x.shelterId, nsCode: x.nsCode, type: x.type,
              capacity: x.capacity, latest: x.latest, asOf: s.asOf, fetchedAt: s.fetchedAt, ttl: ttlIn(48 * HOUR),
            },
          },
        }));
        // BatchWrite can return UnprocessedItems under throttling; resend them (backoff) instead of dropping them.
        let todo: any[] | undefined = chunk;
        for (let tries = 0; todo?.length && tries < 6; tries++) {
          if (tries) await new Promise((r) => setTimeout(r, Math.random() * 50 * 2 ** tries));
          const r: BatchWriteCommandOutput = await client.send(new BatchWriteCommand({ RequestItems: { [table]: todo } }));
          todo = r.UnprocessedItems?.[table];
        }
        if (todo?.length) throw new Error(`occupancy_unprocessed_${todo.length}`);
      }
    },
  };
}
