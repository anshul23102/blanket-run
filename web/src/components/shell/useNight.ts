import { useEffect, useState } from 'react';
import { api, isDemo } from '../../api';
import type { ColdNight } from '../../types';

/** Tonight's cold level for the Night Strip: fetched once, refreshed every 10 minutes. `failed` when there is nothing to show. */
export function useNight(): { night: ColdNight | null; failed: boolean } {
  const [night, setNight] = useState<ColdNight | null>(null);
  const [failed, setFailed] = useState(false);
  // Demo and live are different sources: when the visitor taps "Try the demo" (or leaves it), drop the old reading so a live
  // night is never shown under a "Simulated / Demo" label.
  const [demoTick, setDemoTick] = useState(0);
  useEffect(() => { const f = () => setDemoTick((n) => n + 1); window.addEventListener('br-demo-change', f); return () => window.removeEventListener('br-demo-change', f); }, []);
  const demo = `${isDemo()}-${demoTick}`;
  useEffect(() => {
    let live = true;
    setNight(null);
    const load = () => api.night().then((n) => { if (live) { setNight(n); setFailed(false); } }).catch(() => { if (live) setFailed(true); });
    void load();
    const id = setInterval(load, 10 * 60_000);
    return () => { live = false; clearInterval(id); };
  }, [demo]);
  return { night, failed };
}
