import { defineConfig } from 'vitest/config';

// Root config. The api project needs DynamoDB Local (see api/vitest.config.ts);
// everything else runs as plain unit tests.
export default defineConfig({
  test: {
    projects: [
      'api/vitest.config.ts',
      'web/vitest.config.ts',
      {
        test: {
          name: 'unit',
          include: ['core/**/*.test.ts', 'intake/**/*.test.ts', 'scripts/**/*.test.ts', 'infra/**/*.test.ts'],
          exclude: ['**/node_modules/**', '**/dist/**'],
        },
      },
    ],
  },
});
