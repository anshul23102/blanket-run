/**
 * Live updates behind one interface. Today: polling every 20 s while the page
 * is visible, plus an immediate refresh on reconnect, on return to the tab,
 * and (demo mode) whenever any tab writes. Later: AppSync Events channels
 * `/board` and `/vol/<id>` behind the same `subscribe`.
 */
import { useEffect, useRef, useState } from 'react';
import { isDemo, onDemoChange } from './api';

export interface Live {
  /** Calls onData with fresh data now and on every update; returns unsubscribe. */
  subscribe<T>(channel: string, load: () => Promise<T>, onData: (data: T) => void, onError?: (e: unknown) => void): () => void;
}

export const POLL_MS = 20_000;

export function createPollingLive(intervalMs = POLL_MS): Live {
  return {
    subscribe(_channel, load, onData, onError) {
      let alive = true;
      let busy = false;
      const tick = async () => {
        if (!alive || busy) return;
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return; // save battery and data
        busy = true;
        try {
          const d = await load();
          if (alive) onData(d);
        } catch (e) {
          if (alive) onError?.(e);
        } finally {
          busy = false;
        }
      };
      void tick();
      const timer = setInterval(tick, intervalMs);
      const onVisible = () => document.visibilityState === 'visible' && void tick();
      window.addEventListener('online', tick);
      document.addEventListener('visibilitychange', onVisible);
      const offDemo = isDemo() ? onDemoChange(() => void tick()) : () => {};
      return () => {
        alive = false;
        clearInterval(timer);
        window.removeEventListener('online', tick);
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
