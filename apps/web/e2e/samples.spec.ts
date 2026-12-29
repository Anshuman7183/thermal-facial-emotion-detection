/** The two sample clips, with the real model. The people in them are counted, never judged. */
import { expect, test, type Page } from '@playwright/test'
import { answerForApi, CREW_CLIP, startCounting } from './helpers'

/** Every sample clip that the page asks for. */
function watchClips(page: Page): string[] {
  const clips: string[] = []
  page.on('request', (request) => {
    const { origin, pathname } = new URL(request.url())
    if (/\.mp4$|\/samples\//.test(pathname) && !clips.includes(origin + pathname))
      clips.push(origin + pathname)
  })
  return clips
}

const count = (page: Page) => async () => Number(await page.getByTestId('heads').textContent())

test.beforeEach(async ({ page }) => {
  await answerForApi(page)
})

test('the full lecture hall opens with its own set-up, and plays again', async ({
  page,
  baseURL,
}) => {
  const clips = watchClips(page)
  await page.goto('/class-view')
  await expect(
    page.getByText(/The people in them have nothing to do with this project/),
  ).toHaveCount(2)
  await page.waitForLoadState('networkidle')
  expect(clips).toEqual([])

  await page.getByRole('button', { name: /^Full lecture hall/ }).click()
  await expect(page.getByRole('radio', { name: 'Back wall' })).toBeChecked()
  await expect(page.getByRole('radio', { name: /Large class/ })).toBeChecked()
  await expect(page.getByLabel('Blur the heads')).toBeChecked()
  expect(clips).toEqual([expect.stringMatching(`^${baseURL ?? ''}/samples/lecture-hall-`)])

  await startCounting(page)
  // About 45 people can be seen. This only checks that the clip works, not how good the count is.
  await expect.poll(count(page), { timeout: 45_000 }).toBeGreaterThan(30)
  expect(await count(page)()).toBeLessThan(50)
  // The clip is 12 seconds long, so by now it has started again.
  await page.waitForTimeout(14_000)
  await expect(page.getByText(/^Counting\./)).toBeVisible()
  await expect.poll(count(page)).toBeGreaterThan(30)
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(page.getByRole('button', { name: /^Full lecture hall/ })).toBeVisible()
})

test('the small class opens with its own set-up, and gives the old one back', async ({ page }) => {
  await page.goto('/class-view')
  await page.getByRole('button', { name: /^Small class/ }).click()
  await expect(page.getByRole('radio', { name: 'At the board' })).toBeChecked()
  await expect(page.getByRole('radio', { name: /Small class/ })).toBeChecked()
  await startCounting(page)
  // Five students, sometimes the lecturer, and for a moment a bag and a hand.
  await expect.poll(count(page), { timeout: 45_000 }).toBeGreaterThanOrEqual(5)
  expect(await count(page)()).toBeLessThanOrEqual(8)
  await page.getByRole('button', { name: 'Stop' }).click()
  // In the same visit, a video of your own starts with your own set-up again.
  await page.locator('input[type=file]').setInputFiles(CREW_CLIP)
  await expect(page.getByRole('radio', { name: /Large class/ })).toBeChecked()
})

test('a sample clip that does not download gives a clear message', async ({ page }) => {
  await page.route('**/samples/**', (route) => route.abort())
  await page.goto('/class-view')
  await page.getByRole('button', { name: /^Small class/ }).click()
  await expect(page.getByRole('alert')).toContainText('The sample clip did not open')
  await page.unroute('**/samples/**')
  await page.getByRole('button', { name: /^Small class/ }).click()
  await expect(page.getByRole('button', { name: 'Start counting' })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})
