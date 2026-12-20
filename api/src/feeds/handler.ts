// Lambda entry for the feed jobs, driven by EventBridge Scheduler (wiring lives in infra, owned by Wave 1A):
//   { "job": "sachet" }     every 15 min
//   { "job": "occupancy" }  twice a day
//   { "job": "air" }        hourly
//   { "job": "weather" }    every 10 min (current temperature, feels-like, humidity, wind)
//   { "job": "all" }        default; runs everything (used for a manual refresh)
// Each job is isolated: one failing feed never blocks the others, and the failure is reported, not hidden.
import { fetchSachet } from './sachet.js';
import { fetchOccupancy } from './dusib-occupancy.js';
import { fetchAirQuality } from './air-quality.js';
import { fetchWeather } from './weather.js';
import type { FeedStore, SachetAlert, TextFetch } from './types.js';

export type FeedJob = 'sachet' | 'occupancy' | 'air' | 'weather';
export interface FeedEvent { job?: FeedJob | 'all' }
export interface JobResult { job: FeedJob; ok: boolean; count?: number; error?: string }

export async function runFeeds(
  job: FeedJob | 'all',
  deps: {
    fetchFn: TextFetch; store: FeedStore; now?: () => Date;
    /** Called with the fresh alerts after they are stored (raises tonight's night). Its failure is logged, not a feed failure. */
    onAlerts?: (alerts: SachetAlert[]) => Promise<unknown>;
  },
): Promise<JobResult[]> {
  const now = deps.now ?? (() => new Date());
  const jobs: FeedJob[] = job === 'all' ? ['sachet', 'occupancy', 'air', 'weather'] : [job];
  const out: JobResult[] = [];
  for (const j of jobs) {
    try {
      if (j === 'sachet') {
        const r = await fetchSachet(deps.fetchFn, { now: now() });
        await deps.store.putAlerts(r.alerts, r.fetchedAt);
        out.push({ job: j, ok: true, count: r.alerts.length });
        try { await deps.onAlerts?.(r.alerts); } catch (e) { console.error(JSON.stringify({ feed: 'sachet', onAlerts: e instanceof Error ? e.name : 'error' })); }
      } else if (j === 'occupancy') {
        const snap = await fetchOccupancy(deps.fetchFn, { now: now() });
        await deps.store.putOccupancy(snap);
        out.push({ job: j, ok: true, count: snap.shelters.length });
      } else if (j === 'weather') {
        const w = await fetchWeather(deps.fetchFn, { now: now() });
        await deps.store.putWeather(w);
        out.push({ job: j, ok: true, count: 1 });
      } else {
        const air = await fetchAirQuality(deps.fetchFn, { now: now() });
        await deps.store.putAir(air);
        out.push({ job: j, ok: true, count: 1 });
      }
    } catch (e) {
      out.push({ job: j, ok: false, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return out;
}

let lambdaStore: Promise<FeedStore> | undefined;
export async function handler(event: FeedEvent = {}): Promise<JobResult[]> {
  lambdaStore ??= (async () => {
    const [{ makeDocClient, TABLE_NAME }, { createDynamoFeedStore }] = await Promise.all([import('../table.js'), import('./dynamo-store.js')]);
    return createDynamoFeedStore(makeDocClient(), TABLE_NAME);
  })().catch((e) => { lambdaStore = undefined; throw e; }); // a failed start is retried, not cached
  const fetchFn: TextFetch = (url, init) => globalThis.fetch(url, { ...init, signal: init?.signal ?? AbortSignal.timeout(25_000) });
  const { makeDocClient, TABLE_NAME } = await import('../table.js');
  const { createNightStore, raiseStoredNight } = await import('../cold-check.js');
  const nights = createNightStore(makeDocClient(), TABLE_NAME);
  const results = await runFeeds(event.job ?? 'all', {
    fetchFn, store: await lambdaStore,
    onAlerts: (alerts) => raiseStoredNight(nights, alerts, new Date()),
  });
  for (const r of results) if (!r.ok) console.error(JSON.stringify({ feed: r.job, error: r.error }));
  return results;
}
