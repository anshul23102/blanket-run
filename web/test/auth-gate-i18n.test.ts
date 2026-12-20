import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('sign-in overlay language context', () => {
  it('mounts AuthGate inside an I18nProvider, because it lives in its own React root and CallRow reads the language', () => {
    const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');
    expect(main).toMatch(/<I18nProvider>[\s\S]*<AuthGate \/>[\s\S]*<\/I18nProvider>/);
  });
});
