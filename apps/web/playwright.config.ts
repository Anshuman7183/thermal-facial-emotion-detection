import { defineConfig, devices } from '@playwright/test'

// Not Vite's usual 4173, so the tests can run while another preview is open.
const port = 4273
/** Set this to test a site that is already online, such as a Vercel preview. */
const site = process.env.SITE_URL
/** Lets the tests into a Vercel preview, which otherwise asks for a login. */
const secret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET

/** The short set for the other browsers. */
const SHORT = 'browsers.spec.ts'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // Each test that runs the model uses up to 4 processor cores.
  workers: process.env.CI ? 2 : 4,
  timeout: 90_000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: site ?? `http://localhost:${String(port)}`,
    // A trace would hold the secret.
    trace: secret ? 'off' : 'retain-on-failure',
    extraHTTPHeaders:
      site && secret ? { 'x-vercel-protection-bypass': secret, 'x-vercel-skip-toolbar': '1' } : {},
  },
  projects: [
    { name: 'phone', use: { viewport: { width: 360, height: 740 }, hasTouch: true } },
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    // Only on request, because they need their own browsers: `pnpm e2e --project=firefox`.
    ...(process.argv.some((word) => /firefox|webkit/.test(word)) || process.env.OTHER_BROWSERS
      ? [
          { name: 'firefox', testMatch: SHORT, use: devices['Desktop Firefox'] },
          { name: 'webkit', testMatch: SHORT, use: devices['Desktop Safari'] },
        ]
      : []),
  ],
  webServer: site
    ? undefined
    : {
        // The tests answer for the API themselves. Only lessons-real.spec.ts uses a real one, at
        // the address in API_URL.
        command: `pnpm build && pnpm preview --port ${String(port)} --strictPort`,
        port,
      },
})
