import { defineConfig, devices } from '@playwright/test';
import { config } from 'dotenv';

config({ path: '.env.local', quiet: true });

// README screenshots and a short walkthrough video, not tests.
// Run: npx playwright test -c playwright.capture.config.ts
// Writes screenshots/*.png and screenshots/walkthrough.webm.
export default defineConfig({
  testDir: 'tests/capture',
  testMatch: '*.capture.ts',
  workers: 1,
  retries: 0,
  timeout: 180_000,
  reporter: 'list',
  outputDir: 'test-results/capture',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://localhost:3000',
    viewport: { width: 1280, height: 800 },
    colorScheme: 'light',
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000/favicon.ico', // any page that doesn't need sign-in
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
