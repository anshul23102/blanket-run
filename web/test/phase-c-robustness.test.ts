import { describe, expect, it, vi } from 'vitest';
import { importWithRetry, type RetryEnv } from '../src/lib/lazy-retry';
import { memoryStorage, repairStorage, storageWorks } from '../src/lib/storage-guard';
import { Crash } from '../src/components/ErrorFallback';

const env = (flag = false): RetryEnv & { reloads: number; flag: boolean } => {
  const e = { reloads: 0, flag, wait: async () => {}, reload() { e.reloads++; }, getFlag: () => e.flag, setFlag: (on: boolean) => { e.flag = on; } };
  return e;
};

describe('lazy chunk load failure after a deploy', () => {
  it('a first failure is retried once and the screen loads', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue('ok');
    const e = env();
    await expect(importWithRetry(load, e)).resolves.toBe('ok');
    expect(load).toHaveBeenCalledTimes(2);
    expect(e.reloads).toBe(0);
  });
  it('two failures reload the page once', async () => {
    const e = env();
    const p = importWithRetry(() => Promise.reject(new Error('gone')), e);
    await new Promise((r) => setTimeout(r, 10));
    expect(e.reloads).toBe(1);
    expect(e.flag).toBe(true);
    void p;
  });
  it('a failure after that one reload is thrown, so the error screen shows (no reload loop)', async () => {
    const e = env(true);
    await expect(importWithRetry(() => Promise.reject(new Error('gone')), e)).rejects.toThrow('gone');
    expect(e.reloads).toBe(0);
  });
  it('a success clears the flag so the next deploy gets its own reload', async () => {
    const e = env(true);
    await importWithRetry(() => Promise.resolve(1), e);
    expect(e.flag).toBe(false);
  });
});

describe('storage guard', () => {
  const store = (init: Record<string, string>) => {
    const m = new Map(Object.entries(init));
    return { getItem: (k: string) => m.get(k) ?? null, removeItem: (k: string) => void m.delete(k), has: (k: string) => m.has(k) };
  };
  it('removes corrupted values and keeps good ones', () => {
    const s = store({
      'br-lang': 'xx', 'br-theme': 'night', 'br-my-claims': '{not json', 'br-redirects-seen': '{"a":1}', 'br-dash-sample': '[]',
      'br-alert-centre': '[]', 'br-role': 'volunteer', 'br-auth': '{bad', 'br-demo-v3': 'null',
    });
    const gone = repairStorage(s).sort();
    expect(gone).toEqual(['br-dash-sample', 'br-demo-v3', 'br-lang', 'br-my-claims', 'br-redirects-seen']);
    expect(s.has('br-theme') && s.has('br-role') && s.has('br-alert-centre')).toBe(true);
    expect(s.has('br-auth')).toBe(true); // auth.ts validates its own tokens
  });
  it('blocked or full storage is detected, and the in-memory store behaves like Storage', () => {
    expect(storageWorks(() => { throw new Error('SecurityError'); })).toBe(false);
    expect(storageWorks(() => ({ setItem() { throw new Error('QuotaExceeded'); }, removeItem() {} }) as unknown as Storage)).toBe(false);
    const m = memoryStorage();
    m.setItem('a', '1');
    expect(m.getItem('a')).toBe('1');
    expect(m.length).toBe(1);
    m.removeItem('a');
    expect(m.getItem('a')).toBeNull();
  });
});

describe('Crash boundary', () => {
  it('recovers when the address changes, stays down while it does not', () => {
    const c = new Crash({ children: null, resetKey: '/needs' });
    const set = vi.fn();
    c.setState = set;
    c.state = { failed: true };
    c.componentDidUpdate({ resetKey: '/needs' });
    expect(set).not.toHaveBeenCalled();
    (c as unknown as { props: unknown }).props = { children: null, resetKey: '/map' };
    c.componentDidUpdate({ resetKey: '/needs' });
    expect(set).toHaveBeenCalledWith({ failed: false });
  });
});
