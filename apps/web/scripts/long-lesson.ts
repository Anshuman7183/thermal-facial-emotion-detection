/**
 * Counts a lesson of 10 real minutes, and checks the memory and the report.
 *
 *   pnpm build; pnpm preview --port 4173     in one window
 *   node scripts/long-lesson.ts              in another, or add the address of another site
 */
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const MINUTES = 10
const site = new URL(process.argv[2] ?? 'http://localhost:4173').origin
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
const errors: string[] = []
page.on('pageerror', (error) => errors.push(error.message))

/** The memory of the page and its worker, in MB, after the browser has cleaned up. */
const memory = async () => {
  const bytes = await page.evaluate(async () => {
    const measure = performance as unknown as {
      measureUserAgentSpecificMemory: () => Promise<{ bytes: number }>
    }
    return (await measure.measureUserAgentSpecificMemory()).bytes
  })
  return Math.round(bytes / 1e6)
}

await page.goto(`${site}/class-view?sample=lecture-hall`)
await page.getByRole('button', { name: 'Start counting' }).click()
await page.getByTestId('frame-time').waitFor({ timeout: 120_000 })
const started = Date.now()
const megabytes: number[] = []
for (let minute = 0; minute <= MINUTES; minute++) {
  await page.waitForTimeout(Math.max(0, started + minute * 60_000 - Date.now()))
  megabytes.push(await memory())
  console.log(`After ${String(minute)} minutes: ${String(megabytes.at(-1))} MB`)
}
await page.getByRole('button', { name: 'Stop' }).click()
await page.getByRole('button', { name: 'See the lesson' }).click()
const [file] = await Promise.all([
  page.waitForEvent('download'),
  page.getByRole('button', { name: /CSV/ }).click(),
])
const rows = readFileSync(await file.path(), 'utf8')
  .split(/\r?\n/)
  .filter((row) => /^\d+,/.test(row))
  .map((row) => row.split(','))
const frames = rows.map((row) => Number(row[1]))
console.log(`Minutes in the report: ${rows.map((row) => row[0]).join(' ')}`)
console.log(
  `Frames for each minute: ${frames.join(' ')}, ${String(frames.reduce((a, b) => a + b, 0))} in total`,
)
console.log(`Heads, average for each minute: ${rows.map((row) => row[2]).join(' ')}`)
console.log(`Errors: ${errors.join('; ') || 'none'}. Chrome ${browser.version()}`)
await browser.close()
if (rows.length < MINUTES || errors.length) process.exitCode = 1
