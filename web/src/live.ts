/**
 * Live updates behind one interface. Today: polling every 20 s (+-25 % jitter, so a thousand
 * phones do not tick together) while the page is visible, backing off up to 120 s after errors,
 * plus a refresh on reconnect (after a random 0-5 s, so a reconnect storm is spread out), on
 * return to the tab, and (demo mode) whenever any tab writes. Later: AppSync Events channels
 * `/board` and `/vol/<id>` behind the same `subscribe`.
 */
import { useEffect, useRef, useState } from 'react';
import { isDemo, onDemoChange } from './api';

export interface Live {
  /** Calls onData with fresh data now and on every update; returns unsubscribe. */
  subscribe<T>(channel: string, load: () => Promise<T>, onData: (data: T) => void, onError?: (e: unknown) => void): () => void;
}

export const POLL_MS = 20_000;
const MAX_BACKOFF_MS = 120_000;

/** `ms` +-25 %. */
export function jitter(ms: number, random: () => number = Math.random): number {
  return ms * (0.75 + 0.5 * random());
}
/** Delay before the next poll: jittered interval, doubling per consecutive failure, at most 120 s. */
export function nextPollDelay(intervalMs: number, failures: number, random: () => number = Math.random): number {
  if (failures <= 0) return jitter(intervalMs, random);
  return Math.min(MAX_BACKOFF_MS, jitter(Math.min(MAX_BACKOFF_MS, intervalMs * 2 ** failures), random));
}
/** Random 0-5 s wait after the browser says we are back online. */
export function onlineDelay(random: () => number = Math.random): number {
  return random() * 5000;
}

export function createPollingLive(intervalMs = POLL_MS): Live {
  return {
    subscribe(_channel, load, onData, onError) {
      let alive = true;
      let busy = false;
      let failures = 0;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let onlineTimer: ReturnType<typeof setTimeout> | undefined;
      const arm = () => {
        clearTimeout(timer);
        if (alive) timer = setTimeout(() => void tick(), nextPollDelay(intervalMs, failures));
      };
      const tick = async () => {
        if (!alive || busy) return;
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') { arm(); return; } // save battery and data
        busy = true;
        try {
          const d = await load();
          failures = 0;
          if (alive) onData(d);
        } catch (e) {
          failures++;
          if (alive) onError?.(e);
        } finally {
          busy = false;
          arm();
        }
      };
      void tick();
      const onVisible = () => document.visibilityState === 'visible' && void tick();
      const onOnline = () => { clearTimeout(onlineTimer); onlineTimer = setTimeout(() => void tick(), onlineDelay()); };
      window.addEventListener('online', onOnline);
      document.addEventListener('visibilitychange', onVisible);
      const offDemo = isDemo() ? onDemoChange(() => void tick()) : () => {};
      return () => {
        alive = false;
        clearTimeout(timer);
        clearTimeout(onlineTimer);
        window.removeEventListener('online', onOnline);
        document.removeEventListener('visibilitychange', onVisible);
        offDemo();
      };
    },
  };
}

/**
 * AppSync Events adapter (Task 9). Stubbed: until the Events API exists it
 * delegates to polling, so callers never change.
 */
export function createAppSyncLive(_config: { httpEndpoint: string; realtimeEndpoint: string; auth: () => Promise<string> }): Live {
  return createPollingLive();
}

export const live: Live = createPollingLive();

/** React helper: subscribe to a channel and keep the latest value. */
export function useLive<T>(channel: string, load: () => Promise<T>, deps: unknown[] = []): { data: T | null; error: unknown; updatedAt: number | null; refresh: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [nonce, setNonce] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    return live.subscribe(
      channel,
      () => loadRef.current(),
      (d) => {
        setData(d);
        setError(null);
        setUpdatedAt(Date.now());
      },
      setError,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel, nonce, ...deps]);
  return { data, error, updatedAt, refresh: () => setNonce((n) => n + 1) };
}

const ANNOUNCED_KEY = 'br-alerts-announced';
const readAnnounced = (): string[] => {
  try { const v = JSON.parse(sessionStorage.getItem(ANNOUNCED_KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; }
};
/** True when this alert id was already announced assertively (role=alert) in this browser session. */
export function wasAnnounced(id: string): boolean { return readAnnounced().includes(id); }
/** Remember that the alert was announced, so later mounts (route changes, language switch) stay quiet. */
export function markAnnounced(id: string): void {
  try { const a = readAnnounced(); if (!a.includes(id)) sessionStorage.setItem(ANNOUNCED_KEY, JSON.stringify([...a, id].slice(-50))); } catch { /* private mode: announce again, harmless */ }
}

/** Run `cb` once the browser says we are back online (same 0-5 s spread as polling). Returns unsubscribe. */
export function onReconnect(cb: () => void, random: () => number = Math.random): () => void {
  if (typeof window === 'undefined') return () => {};
  let t: ReturnType<typeof setTimeout> | undefined;
  const h = () => { clearTimeout(t); t = setTimeout(cb, onlineDelay(random)); };
  window.addEventListener('online', h);
  return () => { clearTimeout(t); window.removeEventListener('online', h); };
}

/** React helper: true while the browser believes it is online. */
export function useOnline(): boolean {
  const [on, setOn] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOn(true);
    const down = () => setOn(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);
  return on;
}
