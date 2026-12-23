import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  workers: 1,
  retries: 0,
  timeout: 85000,
  use: {
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    baseURL: 'http://127.0.0.1:4192',
    viewport: { width: 1120, height: 675 },
  },
  webServer: {
    command: 'npm run preview -- --port 4192 --strictPort',
    url: 'http://127.0.0.1:4192',
  },
})
