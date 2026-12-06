import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  // `.e2e.ts` keeps these files out of Vitest's default `*.test.ts` / `*.spec.ts` match.
  testMatch: '*.e2e.ts',
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: 'http://localhost:4173/mood-checkin-local/',
    // Tests check the app, not the offline cache; a service worker would keep stale builds.
    serviceWorkers: 'block',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/mood-checkin-local/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
