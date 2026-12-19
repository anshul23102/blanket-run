// Client side of the feeds job (api/src/feeds): official alerts and air quality. Best effort and silent on
// failure: a missing feed shows nothing, never a wrong number. The read route is added with the API
// in a later wave; until then real mode simply finds nothing and demo mode shows labelled real samples.
import { useEffect, useState } from 'react';
import { API_URL, isDemo } from '../api';
import { sampleAlert, type OfficialAlert } from './alerts';

export interface AirView { usAqi: number | null; pm25: number | null; time: string }
export interface FeedsView { alerts: OfficialAlert[]; air: AirView | null; demo: boolean }

/** The real Open-Meteo reading captured on 19 Dec 2026 09:30 IST (test fixture). Demo only. */
const SAMPLE_AIR: AirView = { usAqi: 164, pm25: 101, time: '2026-12-19T09:30' };

export function useFeeds(): FeedsView {
  const demo = isDemo();
  const [view, setView] = useState<FeedsView>({ alerts: [], air: null, demo });
  useEffect(() => {
    if (demo) {
      setView({ alerts: [sampleAlert], air: SAMPLE_AIR, demo: true });
      return;
    }
    if (!API_URL) return;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 6000);
    fetch(`${API_URL}/feeds/current`, { signal: ctl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<{ alerts?: OfficialAlert[]; air?: AirView | null }>) : null))
      .then((j) => j && setView({ alerts: j.alerts ?? [], air: j.air ?? null, demo: false }))
      .catch(() => {})
      .finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); ctl.abort(); };
  }, [demo]);
  return view;
}
