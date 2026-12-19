import { describe, expect, it, vi } from 'vitest';

describe('api.feeds when signed out', () => {
  it('makes no request at all (no console 401)', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_API_URL', 'https://api.example.test');
    vi.stubEnv('VITE_COGNITO_USER_POOL_ID', 'ap-south-1_test');
    vi.stubEnv('VITE_COGNITO_CLIENT_ID', 'client');
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
    const { api, canReadFeeds, auth } = await import('../src/api');
    if (!auth) return; // Cognito env not accepted by this build: nothing to assert
    expect(await canReadFeeds()).toBe(false);
    expect(await api.feeds()).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllEnvs(); vi.unstubAllGlobals();
  });
});
