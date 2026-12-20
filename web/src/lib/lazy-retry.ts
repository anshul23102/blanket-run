/**
 * Loading a screen's code can fail: the phone lost signal mid-tap, or a new build was deployed and the old hashed file is gone
 * ("Failed to fetch dynamically imported module"). Retry once after a short wait; if it still fails, reload the page once (the reload
 * fetches the new index and its files). A second failure in the same visit is thrown, and the error screen (reload button and the
 * helplines) takes over. `reloaded` is cleared by the next success, so a later deploy gets its own one reload.
 */
const FLAG = 'br-chunk-reloaded';

export interface RetryEnv {
  wait: (ms: number) => Promise<void>;
  reload: () => void;
  getFlag: () => boolean;
  setFlag: (on: boolean) => void;
}

const browserEnv = (): RetryEnv => ({
  wait: (ms) => new Promise((r) => setTimeout(r, ms)),
  reload: () => location.reload(),
  getFlag: () => { try { return sessionStorage.getItem(FLAG) === '1'; } catch { return false; } },
  setFlag: (on) => { try { if (on) sessionStorage.setItem(FLAG, '1'); else sessionStorage.removeItem(FLAG); } catch { /* private mode: no loop guard, but also one reload per failure */ } },
});

export async function importWithRetry<T>(load: () => Promise<T>, env: RetryEnv = browserEnv()): Promise<T> {
  try {
    const m = await load();
    env.setFlag(false);
    return m;
  } catch {
    await env.wait(800);
    try {
      const m = await load();
      env.setFlag(false);
      return m;
    } catch (e) {
      if (!env.getFlag()) {
        env.setFlag(true);
        env.reload();
        return new Promise<T>(() => {}); // the page is going away: stay in the loading state meanwhile
      }
      throw e;
    }
  }
}
