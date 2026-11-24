import { defineConfig, devices } from '@playwright/test';

/**
 * Browser E2E tests. Requires the full stack running (web, API, worker, MySQL, Redis, Mailpit).
 *   BASE_URL=http://localhost:3100 pnpm --filter @tsr/web test:e2e
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: process.env.BASE_URL ?? 'http://localhost:3000', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
