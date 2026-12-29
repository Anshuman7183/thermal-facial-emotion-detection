/** Webcam tests. Chromium's fake camera is used, never a real one. */
import { copyFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import {
  answerForApi,
  brightness,
  CREW,
  CREW_PICTURE,
  expectTotals,
  startCounting,
} from './helpers'

// The fake camera plays a file of JPEG pictures, and one picture is enough. Tests run side by
// side, so each worker has its own copy.
const picture = resolve('test-results-camera', `crew-${process.env.TEST_WORKER_INDEX ?? ''}.mjpeg`)
mkdirSync('test-results-camera', { recursive: true })
copyFileSync(CREW_PICTURE, picture)
test.use({
  // Playwright's small headless browser has no webcam support, so these tests use the full one.
  channel: 'chromium',
  launchOptions: {
    args: ['--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${picture}`],
  },
})

/** Keeps the camera that the page opens, so a test can see if it was turned off. */
async function watchCamera(page: Page) {
  await page.addInitScript(() => {
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async (wanted) => {
      const camera = await real(wanted)
      Object.assign(window, { camera })
      return camera
    }
  })
}
const cameraState = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { camera: MediaStream }).camera.getTracks().map((t) => t.readyState),
  )

test.beforeEach(async ({ page }) => {
  await answerForApi(page)
})

test.describe('with a class in front of the camera', () => {
  test.use({ permissions: ['camera'] })

  test('the webcam is counted, and Stop turns it off', async ({ page }) => {
    await watchCamera(page)
    await page.goto('/class-view')
    await page.getByRole('button', { name: 'Use the webcam' }).click()
    await expect.poll(() => brightness(page)).toBeGreaterThan(10)
    await startCounting(page)
    await expectTotals(page, { front: CREW, away: 0, unsure: 0 })
    await page.getByRole('button', { name: 'Pause' }).click()
    await expect(page.getByText('Paused.')).toBeVisible()
    expect(await cameraState(page)).toEqual(['live'])
    await page.getByRole('button', { name: 'Stop' }).click()
    expect(await cameraState(page)).toEqual(['ended'])
    expect(await brightness(page)).toBeNull()
  })

  test('leaving the page turns the webcam off', async ({ page }) => {
    await watchCamera(page)
    await page.goto('/class-view')
    await page.getByRole('button', { name: 'Use the webcam' }).click()
    await expect(page.getByRole('button', { name: 'Start counting' })).toBeVisible()
    await page.getByRole('navigation').getByRole('link', { name: 'Lessons' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lessons')
    expect(await cameraState(page)).toEqual(['ended'])
  })

  test('no heads gives a clear message', async ({ page }) => {
    await page.goto('/class-view')
    await page.getByRole('button', { name: 'Use the webcam' }).click()
    // Only the sky above the crew.
    await page.getByLabel('Count only inside a box').check()
    await page.getByRole('slider', { name: 'Bottom edge' }).fill('18')
    await startCounting(page)
    await expect(page.getByText('No heads found in the last frame.')).toBeVisible({
      timeout: 45_000,
    })
    await expect(page.getByTestId('heads')).toHaveText('0')
  })
})

test.describe('without a camera to use', () => {
  test('a refused camera gives a clear message', async ({ page }) => {
    await page.goto('/class-view')
    await page.getByRole('button', { name: 'Use the webcam' }).click()
    await expect(page.getByRole('alert')).toContainText('not allowed to use the camera')
    await expect(page.getByRole('button', { name: 'Use the webcam' })).toBeEnabled()
  })

  test('no camera gives a clear message', async ({ page }) => {
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException('Requested device not found', 'NotFoundError'))
    })
    await page.goto('/class-view')
    await page.getByRole('button', { name: 'Use the webcam' }).click()
    await expect(page.getByRole('alert')).toContainText('No camera was found')
  })
})
