import { useEffect, useState } from 'react';
import { api } from '../../api';
import type { ColdNight } from '../../types';

/** Tonight's cold level for the Night Strip: fetched once, refreshed every 10 minutes. `failed` when there is nothing to show. */
export function useNight(): { night: ColdNight | null; failed: boolean } {
  const [night, setNight] = useState<ColdNight | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    const load = () => api.night().then((n) => { if (live) { setNight(n); setFailed(false); } }).catch(() => { if (live) setFailed(true); });
    void load();
    const id = setInterval(load, 10 * 60_000);
    return () => { live = false; clearInterval(id); };
  }, []);
  return { night, failed };
}
