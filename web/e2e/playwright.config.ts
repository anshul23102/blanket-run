import { defineConfig } from '@playwright/test';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

// Playwright 1.66 wants chromium_headless_shell-1260; if that is not cached, fall back to any cached headless shell
// (avoids a browser download). Set PW_CHROME to override.
function findChrome(): string | undefined {
  if (process.env.PW_CHROME) return process.env.PW_CHROME;
  const root = join(homedir(), 'Library/Caches/ms-playwright');
  if (!existsSync(root)) return undefined;
  const dirs = readdirSync(root).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse();
  for (const d of dirs) {
    const p = join(root, d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell');
    if (existsSync(p)) return p;
  }
  return undefined;
}

const executablePath = findChrome();
const use = { baseURL: 'http://localhost:5180', launchOptions: executablePath ? { executablePath } : {} };

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  timeout: 60_000,
  retries: 0,
  workers: 2,
  reporter: [['list'], ['json', { outputFile: 'results.json' }]],
  use,
  webServer: {
    command: 'npx vite --port 5180 --strictPort --bypass-lock',
    cwd: '..',
    url: 'http://localhost:5180',
    reuseExistingServer: true,
    timeout: 60_000,
  },
  projects: [
    { name: 'phone-375', use: { ...use, viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true } },
    { name: 'laptop-1200', use: { ...use, viewport: { width: 1200, height: 800 } } },
  ],
});
