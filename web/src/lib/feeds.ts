// Client side of the feeds job (api/src/feeds): official alerts, shelter occupancy and air quality, from
// GET /feeds/current. Best effort and silent on failure: a missing feed shows nothing, never a wrong number.
// Demo mode shows labelled real samples served by the in-browser demo backend.
import { useEffect, useState } from 'react';
import { api, isDemo, type FeedsReply } from '../api';
import { activeOnly, sampleAlert, type OfficialAlert } from './alerts';

export interface AirView { usAqi: number | null; pm25: number | null; time: string }
export interface OccupancyView { asOf: string | null; reporting: number; total: number }
export interface FeedsView { alerts: OfficialAlert[]; air: AirView | null; occupancy: OccupancyView | null; demo: boolean }

/** Real mode drops expired alerts; demo keeps its (old, real) sample so the banner can be seen, labelled "Demo". */
export function normalizeFeeds(raw: FeedsReply | null | undefined, o: { demo: boolean; now?: Date }): FeedsView {
  const r = raw ?? {};
  const all = Array.isArray(r.alerts) ? (r.alerts as OfficialAlert[]) : [];
  const occ = r.occupancy;
  return {
    alerts: o.demo ? all : activeOnly(all, o.now),
    air: r.air ? { usAqi: typeof r.air.aqi === 'number' ? r.air.aqi : null, pm25: null, time: r.air.asOf } : null,
    occupancy: occ && typeof occ.reporting === 'number' && typeof occ.total === 'number' ? { asOf: occ.asOf ?? null, reporting: occ.reporting, total: occ.total } : null,
    demo: o.demo,
  };
}

const EMPTY = (demo: boolean): FeedsView => ({ alerts: [], air: null, occupancy: null, demo });

export function useFeeds(): FeedsView {
  const demo = isDemo();
  const [view, setView] = useState<FeedsView>(() => EMPTY(demo));
  useEffect(() => {
    let alive = true;
    const timer = new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 6000));
    Promise.race([api.feeds(), timer])
      .then((j) => alive && setView(normalizeFeeds(j, { demo })))
      .catch(() => {
        // Demo with no reply: the labelled sample, so the screens can still be shown. Real: nothing.
        if (alive && demo) setView(normalizeFeeds({ alerts: [sampleAlert] }, { demo }));
      });
    return () => { alive = false; };
  }, [demo]);
  return view;
}
