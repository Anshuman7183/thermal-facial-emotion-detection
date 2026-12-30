/**
 * Measures the thermal page: from the button to the answer, in the Chrome on this computer.
 *
 *   pnpm build; pnpm preview --port 4173     in one window
 *   node scripts/measure-thermal.ts          in another, or add the address of another site
 */
import { chromium } from '@playwright/test'

const TIMES = 20
const site = new URL(process.argv[2] ?? 'http://localhost:4173').origin
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()

/** The bytes of each file as they travel, so after compression. */
const sizes = new Map<string, number>()
page.context().on('requestfinished', (request) => {
  if (!/\.(onnx|wasm)$/.test(new URL(request.url()).pathname)) return
  void request.sizes().then(({ responseBodySize }) => {
    sizes.set(new URL(request.url()).pathname, responseBodySize)
  })
})

await page.goto(`${site}/thermal-close-up`)
await page.getByRole('button', { name: 'Sample: Face with glasses' }).click()
await page.getByRole('img', { name: 'Face with glasses' }).waitFor()

/** Presses the button inside the page, and waits until the answer is there. */
const once = () =>
  page.evaluate(async () => {
    const button = [...document.querySelectorAll('button')].find(
      ({ textContent }) => textContent === 'Read the picture',
    )
    const from = performance.now()
    button?.click()
    const shown = () => document.querySelector('[data-testid=likely]') !== null
    // The old answer goes away first.
    while (shown()) await new Promise(requestAnimationFrame)
    while (!shown()) await new Promise(requestAnimationFrame)
    return performance.now() - from
  })

const first = await once()
const times: number[] = []
for (let i = 0; i < TIMES; i++) times.push(await once())
times.sort((a, b) => a - b)
const middle = ((times[TIMES / 2 - 1] ?? NaN) + (times[TIMES / 2] ?? NaN)) / 2
console.log(`Site: ${site}. Chrome ${browser.version()}`)
console.log(`First answer, with the download: ${(first / 1000).toFixed(1)} s`)
console.log(
  `Next answers: median ${middle.toFixed(0)} ms, from ${(times[0] ?? NaN).toFixed(0)} to ${(times.at(-1) ?? NaN).toFixed(0)} ms, ${String(TIMES)} times`,
)
for (const [file, bytes] of sizes) console.log(`${file}: ${String(bytes)} bytes on the way`)
await browser.close()
