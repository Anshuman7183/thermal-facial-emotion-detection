import { defineConfig } from '@playwright/test'

const port = 4173

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // Each test that runs the model uses up to 4 processor cores.
  workers: process.env.CI ? 2 : 4,
  timeout: 90_000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://localhost:${String(port)}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'phone', use: { viewport: { width: 360, height: 740 }, hasTouch: true } },
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    // The security rules allow only the real API address. The tests answer it themselves, so
    // they never wake the real API.
    command: `pnpm build && pnpm preview --port ${String(port)} --strictPort`,
    env: { VITE_API_URL: 'https://thermal-emotion-api.onrender.com' },
    port,
  },
})
