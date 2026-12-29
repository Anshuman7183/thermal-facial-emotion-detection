import { expect, type Page } from '@playwright/test'

export const API_STATUS = 'https://thermal-emotion-api.onrender.com/ready'

/** Seven astronauts who face the camera. See docs/DATA.md. */
export const CREW_PICTURE = 'e2e/pictures/nasa-sts125-crew.jpg'
export const CREW_CLIP = 'e2e/pictures/nasa-sts125-crew.webm'
export const CREW = 7
/** The same crew, made so small that each head is about 20 pixels wide in a full HD frame. */
export const FAR_CREW_CLIP = 'e2e/pictures/nasa-sts125-crew-far.webm'

/** The tests answer for the API, so they never wake the real one. */
export async function answerForApi(page: Page) {
  await page.route(API_STATUS, (route) =>
    route.fulfill({
      json: { status: 'ready', database: 'ok' },
      headers: { 'access-control-allow-origin': '*' },
    }),
  )
}

export async function openClip(
  page: Page,
  clip: Parameters<ReturnType<Page['locator']>['setInputFiles']>[0] = CREW_CLIP,
) {
  await page.goto('/class-view')
  await page.locator('input[type=file]').setInputFiles(clip)
}

export const startCounting = (page: Page) =>
  page.getByRole('button', { name: 'Start counting' }).click()

/** Waits until the last frame has these totals. */
export async function expectTotals(
  page: Page,
  totals: { front: number; away: number; unsure: number },
) {
  const heads = totals.front + totals.away + totals.unsure
  await expect(page.getByTestId('heads')).toHaveText(String(heads), { timeout: 45_000 })
  await expect(page.getByTestId('front')).toHaveText(String(totals.front))
  await expect(page.getByTestId('away')).toHaveText(String(totals.away))
  await expect(page.getByTestId('unsure')).toHaveText(String(totals.unsure))
}

/** Average brightness of the picture on the page, from 0 to 255. Null when there is no picture. */
export const brightness = (page: Page) =>
  page.locator('main canvas').evaluate((element) => {
    const canvas = element as HTMLCanvasElement
    if (!canvas.width || !canvas.height) return null
    const data = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data
    if (!data) return null
    let sum = 0
    for (let i = 0; i < data.length; i += 4)
      sum += (data[i] ?? 0) + (data[i + 1] ?? 0) + (data[i + 2] ?? 0)
    return sum / (data.length / 4) / 3
  })
