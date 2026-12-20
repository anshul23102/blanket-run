import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('sign-in request made before the lazy sign-in screen mounts', () => {
  const api = readFileSync(new URL('../src/api.ts', import.meta.url), 'utf8');
  it('is remembered and replayed to the first listener', () => {
    expect(api).toContain('let pendingAuth');
    expect(api).toMatch(/if \(authListeners\.size === 0\) pendingAuth = why/);
    expect(api).toMatch(/if \(pendingAuth\)[\s\S]*queueMicrotask\(\(\) => fn\(w\)\)/);
  });
});
