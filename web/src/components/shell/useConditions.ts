import { useEffect, useState } from 'react';
import { api, isDemo } from '../../api';
import type { ConditionsReply } from '../../lib/conditions';

/** One shared poll for every screen that shows live conditions: refreshed every 5 minutes, and again when the tab or the network comes back. */
const REFRESH_MS = 5 * 60_000;
let current: ConditionsReply | null = null;
/** Which source `current` came from: a live reading must not outlive a switch into the demo (or the other way round). */
let currentDemo = false;
let inflight: Promise<void> | null = null;
let lastTry = 0;
const subs = new Set<(c: ConditionsReply | null) => void>();

let inflightDemo = false;

function load(force = false): Promise<void> {
  if (inflight && inflightDemo === isDemo()) return inflight;
  if (!force && Date.now() - lastTry < 30_000) return Promise.resolve(); // several screens mounting at once: one call
  lastTry = Date.now();
  const asked = isDemo();
  inflightDemo = asked;
  const mine: Promise<void> = api.weather()
    // A reply that arrives after the visitor switched between live and demo is thrown away: never a live reading under a Demo label.
    .then((c) => { if (asked !== isDemo()) return; current = c; currentDemo = asked; subs.forEach((f) => f(c)); })
    .catch(() => { /* keep the last good reading; its age tells the truth */ })
    .finally(() => { if (inflight === mine) inflight = null; });
  inflight = mine;
  return mine;
}

export function useConditions(): ConditionsReply | null {
  const [c, setC] = useState<ConditionsReply | null>(current);
  useEffect(() => {
    subs.add(setC);
    const stale = current !== null && currentDemo !== isDemo();
    if (stale) { current = null; lastTry = 0; setC(null); } else if (current) setC(current);
    void load(stale);
    const id = setInterval(() => void load(true), REFRESH_MS);
    const wake = () => { if (document.visibilityState !== 'hidden') void load(); };
    const switched = () => { current = null; lastTry = 0; setC(null); void load(true); };
    window.addEventListener('br-demo-change', switched);
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    return () => { window.removeEventListener('br-demo-change', switched); subs.delete(setC); clearInterval(id); document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake); };
  }, []);
  return c;
}

/** For tests: forget the shared state. */
export function resetConditionsForTest() { current = null; currentDemo = false; inflight = null; lastTry = 0; subs.clear(); }
