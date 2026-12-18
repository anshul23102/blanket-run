import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'api',
    root: new URL('.', import.meta.url).pathname,
    include: ['test/**/*.test.ts'],
    globalSetup: ['test/global-setup.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
