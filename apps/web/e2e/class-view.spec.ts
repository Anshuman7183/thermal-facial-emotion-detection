/** These tests run the real model, on a clip made from a NASA crew portrait. */
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import {
  answerForApi,
  brightness,
  CREW,
  expectTotals,
  FAR_CREW_CLIP,
  openClip,
  startCounting,
} from './helpers'

const ALL_FRONT = { front: CREW, away: 0, unsure: 0 }

test.beforeEach(async ({ page }) => {
  await answerForApi(page)
})

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' ')}`)).toEqual([])
  const tooWide = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(tooWide).toBe(0)
}

test('a video is counted, paused and stopped', async ({ page }) => {
  await openClip(page)
  // The set-up shows a picture, not a black box.
  await expect.poll(() => brightness(page)).toBeGreaterThan(10)

  await startCounting(page)
  await expectTotals(page, ALL_FRONT)
  await expect(page.getByText(/The model runs on the (processor|graphics card)/)).toBeVisible()
  await expect(page.getByTestId('frame-time')).toHaveText(/^\d+\.\d\d$/)
  // The very first frame counts too, so the average is exact.
  const table = page.getByRole('table')
  await expect(table.getByRole('row').nth(1)).toHaveText(/^1\s*7\.0\s*0\.0\s*0\.0$/)
  await expect(page.getByTestId('minute-bar')).toHaveCount(1)

  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(page.getByText('Paused.')).toBeVisible()
  await page.getByRole('button', { name: 'Go on' }).click()
  await expect(page.getByText(/^Counting\./)).toBeVisible()

  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(page.getByRole('button', { name: 'Use the webcam' })).toBeVisible()
  expect(await brightness(page)).toBeNull()
  // The totals stay.
  await expect(page.getByTestId('heads')).toHaveText(String(CREW))
  await expect(page.getByTestId('minute-bar')).toHaveCount(1)
})

test('a video that ends says so, and turns itself off', async ({ page }) => {
  await openClip(page)
  await startCounting(page)
  await expect(page.getByText(/^The video has ended\./)).toBeVisible({ timeout: 60_000 })
  expect(await brightness(page)).toBeNull()
  await expect(page.getByTestId('heads')).toHaveText(String(CREW))
})

test('from the back wall, someone who faces the camera is turned away', async ({ page }) => {
  await openClip(page)
  await page.getByRole('radio', { name: 'Back wall' }).check({ force: true })
  await page.getByRole('radio', { name: /Small class/ }).check({ force: true })
  await startCounting(page)
  await expectTotals(page, { front: 0, away: CREW, unsure: 0 })
})

test('Large room finds small heads that Large class misses', async ({ page }) => {
  await openClip(page, FAR_CREW_CLIP)
  await page.getByRole('radio', { name: /Large room/ }).check({ force: true })
  await startCounting(page)
  const heads = async () => Number(await page.getByTestId('heads').textContent())
  // At least, because at this size the model can take the badges on a space suit for a head.
  await expect.poll(heads, { timeout: 45_000 }).toBeGreaterThanOrEqual(CREW)
  // The size can be changed while counting.
  await page.getByText('Change the set-up').click()
  await page.getByRole('radio', { name: /Large class/ }).check({ force: true })
  await expect.poll(heads, { timeout: 30_000 }).toBeLessThan(CREW)
})

test('the counting area works with the keyboard', async ({ page }) => {
  await openClip(page)
  await page.getByLabel('Count only inside a box').check()
  const edge = page.getByRole('slider', { name: 'Right edge' })
  await edge.focus()
  await page.keyboard.press('Home')
  // An edge can't pass the opposite edge.
  await expect(edge).toHaveAttribute('aria-valuetext', '15 percent')
  for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowRight')
  await expect(edge).toHaveAttribute('aria-valuetext', '45 percent')
  await startCounting(page)
  // Three of the seven stand in the left 45 percent of the picture.
  await expectTotals(page, { front: 3, away: 0, unsure: 0 })
})

test('the counting area can be drawn on the picture', async ({ page }) => {
  await openClip(page)
  await page.getByLabel('Count only inside a box').check()
  const area = page.getByTestId('area')
  await area.scrollIntoViewIfNeeded()
  const box = await area.boundingBox()
  if (!box) throw new Error('No picture')
  await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.1)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.5)
  await page.mouse.move(box.x + box.width * 0.98, box.y + box.height * 0.6)
  await page.mouse.up()
  await expect(page.getByRole('slider', { name: 'Left edge' })).toHaveValue('55')
  await expect(page.getByRole('slider', { name: 'Bottom edge' })).toHaveValue('60')
  await startCounting(page)
  await expectTotals(page, { front: 3, away: 0, unsure: 0 })
})

test('heads are blurred until the switch is turned off', async ({ page }) => {
  await openClip(page)
  await startCounting(page)
  await expectTotals(page, ALL_FRONT)
  await page.getByRole('button', { name: 'Pause' }).click()
  /** How much neighbouring pixels differ inside the first face: high for detail, low for a blur. */
  const detail = () =>
    page.locator('main canvas').evaluate((element) => {
      const canvas = element as HTMLCanvasElement
      const [x, y] = [Math.round(canvas.width * 0.09), Math.round(canvas.height * 0.26)]
      const width = Math.round(canvas.width * 0.03)
      const { data } = canvas.getContext('2d')?.getImageData(x, y, width, 60) ?? {}
      if (!data) throw new Error('No picture')
      let sum = 0
      for (let i = 4; i < data.length; i += 4) sum += Math.abs((data[i] ?? 0) - (data[i - 4] ?? 0))
      return sum / (data.length / 4)
    })
  const blurred = await detail()
  await page.getByLabel('Blur the heads').uncheck()
  await expect.poll(detail).toBeGreaterThan(blurred * 1.5)
  await page.getByLabel('Blur the heads').check()
  await expect.poll(detail).toBe(blurred)
})

test('every step is accessible and fits the screen', async ({ page }) => {
  await openClip(page)
  await page.getByLabel('Count only inside a box').check()
  await expectAccessible(page)
  await startCounting(page)
  await expect(page.getByTestId('heads')).not.toHaveText('–', { timeout: 45_000 })
  await page.getByText('Change the set-up').click()
  await page.getByRole('button', { name: 'Show the numbers as a table' }).click()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Stop' }).click()
  await expectAccessible(page)
})

test('a file that is not a video gives a clear message', async ({ page }) => {
  await openClip(page, { name: 'lesson.mp4', mimeType: 'video/mp4', buffer: Buffer.from('no') })
  await expect(page.getByRole('alert')).toContainText('This video can’t be opened')
  await expect(page.getByRole('button', { name: 'Use the webcam' })).toBeVisible()
})

test('a failed download gives a clear message, and can be tried again', async ({ page }) => {
  await page.route('**/*.onnx', (route) => route.abort())
  await openClip(page)
  await startCounting(page)
  await expect(page.getByRole('alert')).toContainText('The model did not download')
  await page.unroute('**/*.onnx')
  await startCounting(page)
  await expectTotals(page, ALL_FRONT)
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('a browser that can’t run the model gives a clear message', async ({ page }) => {
  // The right size, but not a program. This is what a browser without the needed features sees.
  await page.route('**/*.wasm', async (route) => {
    const { length: size } = await (await route.fetch()).body()
    await route.fulfill({ body: Buffer.alloc(size), contentType: 'application/wasm' })
  })
  await openClip(page)
  await startCounting(page)
  await expect(page.getByRole('alert')).toContainText('This browser can’t run the model', {
    timeout: 45_000,
  })
})
