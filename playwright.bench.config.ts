import { defineConfig, devices } from '@playwright/test';
import { config } from 'dotenv';

config({ path: '.env.local', quiet: true });

// Navigation timing, not tests. Start a server first (production build gives
// numbers close to Vercel), then:
//   BENCH_URL=http://localhost:3100 npx playwright test -c playwright.bench.config.ts
export default defineConfig({
  testDir: 'tests/bench',
  testMatch: '*.bench.ts',
  workers: 1,
  retries: 0,
  timeout: 300_000,
  reporter: 'list',
  outputDir: 'test-results/bench',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: process.env.BENCH_URL ?? 'http://localhost:3000',
    viewport: { width: 1280, height: 800 },
  },
});
