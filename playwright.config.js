import { defineConfig } from '@playwright/test';

const PORT = 4179;

/** Browser tests of the built page in `dist/`; `npm run test:browser` builds it first. */
export default defineConfig({
  testDir: 'tests/browser',
  // Not *.test.js or *.spec.js, which Vitest would pick up
  testMatch: '*.browser.js',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // A test that passes only on the second try is reported as flaky
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  // The 3D view is drawn without a graphics card, which is slow on a busy machine
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://127.0.0.1:${PORT}/egg_formula/`,
    browserName: 'chromium',
    // Small, so that there is less to draw, but outside the layouts for phones (up to 768 px wide or 500 px high)
    viewport: { width: 800, height: 520 },
  },
  webServer: {
    command: `npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}/egg_formula/`,
    // vite.config.js opens the default browser, for the preview server too
    env: { BROWSER: 'none' },
  },
});
