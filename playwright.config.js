// End-to-end (tests/e2e) and API integration (tests/integration) tests.
//
//   npx playwright test                 # everything
//   npx playwright test --project=site  # one part: site, admin, pos, integration
//
// Playwright starts everything itself: the API on a throwaway SQLite database
// (tests/support/start-api.mjs) and production builds of the website, the
// admin panel and the POS, each pointed at that API. Nothing here can reach
// the live database. Uses the Microsoft Edge already installed on Windows,
// so no browser download is needed.
import { defineConfig } from '@playwright/test'
import { PORTS, URLS } from './tests/support/config.mjs'

// A production build, served as the live server serves it (tests/support/serve-build.mjs).
const build = (outDir, port, base = '/', fromRoot = '') =>
  `npx vite build --outDir "${outDir}" --emptyOutDir --logLevel warn && node ${fromRoot}tests/support/serve-build.mjs "${outDir}" ${port} ${base}`
const appEnv = { VITE_API_URL: URLS.api }

export default defineConfig({
  testDir: './tests',
  testMatch: ['e2e/**/*.spec.js', 'integration/**/*.spec.js'],
  outputDir: './test-results/artifacts',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 3,
  retries: 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'test-results/html-report', open: 'never' }],
    ['json', { outputFile: 'test-results/results.json' }],
  ],
  use: {
    channel: 'msedge',
    headless: true,
    locale: 'en-PK',
    timezoneId: 'Asia/Karachi',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 45_000,
  },
  projects: [
    { name: 'site', testMatch: 'e2e/site*.spec.js', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'admin', testMatch: 'e2e/admin*.spec.js', use: { viewport: { width: 1440, height: 900 } } },
    // One at a time: the till's tests all sell, bill and book at the same branch, and SQLite takes one writer at a time.
    { name: 'pos', testMatch: 'e2e/pos*.spec.js', workers: 1, use: { viewport: { width: 1366, height: 768 } } },
    { name: 'integration', testMatch: 'integration/**/*.spec.js' },
  ],
  webServer: [
    { command: 'node tests/support/start-api.mjs', url: `http://127.0.0.1:${PORTS.api}/up`, timeout: 240_000, reuseExistingServer: false, stdout: 'pipe' },
    { command: build('test-results/.build/site', PORTS.site), url: URLS.site, env: appEnv, timeout: 240_000, reuseExistingServer: false },
    { command: build('../test-results/.build/admin', PORTS.admin, '/admin-panel', '../'), cwd: 'admin-panel', url: `${URLS.admin}/login`, env: appEnv, timeout: 240_000, reuseExistingServer: false },
    { command: build('../test-results/.build/pos', PORTS.pos, '/', '../'), cwd: 'desktop-app', url: URLS.pos, env: appEnv, timeout: 240_000, reuseExistingServer: false },
  ],
})
