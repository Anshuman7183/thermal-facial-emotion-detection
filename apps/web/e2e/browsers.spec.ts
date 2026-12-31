/** The short set for Firefox and WebKit: every page, one class clip and one thermal sample. */
import { expect, test } from '@playwright/test'
import { answerForApi, CREW, CREW_CLIP, expectTotals, openClip, startCounting } from './helpers'

test.beforeEach(async ({ page }) => {
  await answerForApi(page)
})

test('every page opens without an error', async ({ page }) => {
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  for (const path of [
    '/',
    '/class-view',
    '/thermal-close-up',
    '/lessons',
    '/lessons/example',
    '/how-it-works',
  ]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  }
  expect(problems).toEqual([])
})

test('a class clip is counted', async ({ page }) => {
  await openClip(page, CREW_CLIP)
  await startCounting(page)
  await expectTotals(page, { front: CREW, away: 0, unsure: 0 })
})

test('the sample clip of the home page is counted, or the page says why not', async ({ page }) => {
  await page.goto('/class-view?sample=lecture-hall')
  const start = page.getByRole('button', { name: 'Start counting' })
  const alert = page.getByRole('alert')
  await expect(start.or(alert)).toBeVisible({ timeout: 30_000 })
  if (await alert.isVisible()) {
    test.info().annotations.push({ type: 'not possible here', description: 'plays no H.264' })
    await expect(alert).toContainText('this browser can’t play its format')
    return
  }
  await start.click()
  await expect
    .poll(async () => Number(await page.getByTestId('heads').textContent()), { timeout: 60_000 })
    .toBeGreaterThan(30)
})

test('a thermal sample gets an answer', async ({ page }) => {
  await page.goto('/thermal-close-up?sample=glasses')
  await page.getByRole('button', { name: 'Read the picture' }).click()
  await expect(page.getByTestId('likely')).toHaveText(/^(Not sure|Most likely \w+)$/, {
    timeout: 60_000,
  })
})

test('a video that gives no picture is explained, and not counted as 0 heads', async ({ page }) => {
  await openClip(page, CREW_CLIP)
  await expect(page.getByRole('button', { name: 'Start counting' })).toBeVisible()
  await page.evaluate(() => {
    const pen = CanvasRenderingContext2D.prototype
    const drawImage = Reflect.get(pen, 'drawImage') as (...all: unknown[]) => void
    pen.drawImage = function (...all: unknown[]) {
      if (!(all[0] instanceof HTMLVideoElement)) Reflect.apply(drawImage, this, all)
    }
  })
  await startCounting(page)
  await expect(page.getByRole('alert')).toContainText('does not give the pictures of the video', {
    timeout: 45_000,
  })
})
