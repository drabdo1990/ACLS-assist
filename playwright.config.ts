import { defineConfig, devices } from '@playwright/test';

// End-to-end tests run against the production build (`vite preview`), the same bundle that ships.
// The service worker is blocked so every run starts from a clean network and cache.
const PORT = 4173;

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    serviceWorkers: 'block',
    locale: 'en-US',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      // Phone-sized: the HUD is built for a 375 px wide screen.
      name: 'phone',
      use: { ...devices['Desktop Chrome'], viewport: { width: 375, height: 812 } },
    },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
