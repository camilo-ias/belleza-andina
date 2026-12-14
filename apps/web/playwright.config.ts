import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests: a real browser against the real stack (web + API + database).
 * Start it first, from the repository root: `docker compose up -d`.
 * E2E_BASE_URL points the tests at another deployment (default: the Vite dev server).
 */
export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  // The enunciado asks for Chrome, Edge and Firefox. "msedge" needs Edge installed (it is on
  // Windows); Firefox needs `npx playwright install firefox`.
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'msedge', use: { ...devices['Desktop Edge'], channel: 'msedge' } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  ],
});
