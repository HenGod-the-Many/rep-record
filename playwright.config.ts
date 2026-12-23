import { defineConfig } from '@playwright/test';

/**
 * User tests (W-31): a real browser at iPhone size uses the built app the way a
 * person would. `npm run e2e` builds first; see docs/verification-plan.md.
 *
 * WebKit is the nearest thing to Safari outside a phone. It is off unless
 * E2E_WEBKIT is set, because it needs its own browser download.
 */
const PORT = 4175;
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 };

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'screenshots-tmp/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    ...phone,
    baseURL: `http://localhost:${PORT}/rep-record/`,
    locale: 'en-US',
    timezoneId: 'America/Chicago',
    actionTimeout: 5_000,
    // Tests start from an empty phone; only the offline test wants the service worker.
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'phone', use: { browserName: 'chromium' } },
    ...(process.env.E2E_WEBKIT ? [{ name: 'safari', use: { browserName: 'webkit' as const } }] : []),
  ],
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/rep-record/`,
    reuseExistingServer: !process.env.CI,
  },
});
