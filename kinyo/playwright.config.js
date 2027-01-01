import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'test',
  use: {
    baseURL: 'http://127.0.0.1:5178',
    viewport: { width: 1200, height: 850 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5178 --strictPort',
    url: 'http://127.0.0.1:5178',
    reuseExistingServer: !process.env.CI,
  },
})
