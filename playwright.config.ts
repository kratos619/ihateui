import { defineConfig, devices } from '@playwright/test';

// T-003: the same checks in all three engines. Headless timing is regression-only, never an fps claim.
export default defineConfig({
  testDir: 'tests/browsers',
  reporter: 'list',
  timeout: 60_000,
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
