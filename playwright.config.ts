import { defineConfig, devices } from "@playwright/test";

// Deliberately not Astro's 4321: with reuseExistingServer, a running `astro dev` there would be
// tested instead of dist/ (dev toolbar and all). Override with `PORT=… npm run test:e2e`.
const PORT = Number(process.env.PORT ?? 4399);
// The "consent" project runs against a second build with dummy GA4/Pixel IDs (dist-consent/),
// served by the same static server on its own port. Default builds ship no analytics at all.
const CONSENT_PORT = Number(process.env.CONSENT_PORT ?? PORT + 1);

export default defineConfig({
  testDir: "./tests",
  testIgnore: "unit/**",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },

  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      grepInvert: /@consent/,
    },
    {
      name: "consent",
      use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${CONSENT_PORT}` },
      grep: /@consent/,
    },
  ],

  webServer: {
    // `astro preview` detaches into a managed background process in this Astro
    // version, which doesn't fit Playwright's foreground-process contract — see
    // scripts/static-server.mjs for why we serve the build output ourselves instead.
    command: `npm run build && npm run build:consent && PORT=${PORT} CONSENT_PORT=${CONSENT_PORT} node scripts/static-server.mjs`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
  },
});
