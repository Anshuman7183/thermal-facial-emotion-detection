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

test('TEMPORARY: how WebKit gives the picture of a video', async ({ page }) => {
  test.skip(test.info().project.name !== 'webkit')
  await page.route('**/crew.webm', (route) =>
    route.fulfill({ path: 'e2e/pictures/nasa-sts125-crew.webm', contentType: 'video/webm' }),
  )
  await page.goto('/class-view')
  const found = await page.evaluate(async () => {
    /* eslint-disable */
    const out: Record<string, unknown> = {}
    const look = (source: any, w: number, h: number) => {
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const pen = canvas.getContext('2d')!
      pen.drawImage(source, 0, 0, w, h)
      const { data } = pen.getImageData(0, 0, w, h)
      let red = 0
      let alpha = 0
      for (let i = 0; i < data.length; i += 4) {
        red += data[i]!
        alpha += data[i + 3]!
      }
      return [red / (data.length / 4), alpha / (data.length / 4)].map(Math.round)
    }
    for (const src of ['/crew.webm', '/samples/lecture-hall-9c41a803.mp4'])
      for (const inside of [false, true]) {
        const key = src.slice(-4) + (inside ? ' in page' : ' loose')
        const video = document.createElement('video')
        video.muted = true
        video.playsInline = true
        if (inside) {
          video.style.cssText = 'position:fixed;left:0;top:0;width:320px;height:200px'
          document.body.append(video)
        }
        video.src = src
        await new Promise((done) => {
          video.onloadeddata = done
          video.onerror = done
        })
        const size = [video.videoWidth, video.videoHeight] as const
        out[key + ' loaded'] = [...size, ...look(video, ...size)]
        await video.play().catch((e) => (out[key + ' play'] = String(e)))
        await new Promise((done) => setTimeout(done, 1500))
        out[key + ' playing'] = [video.currentTime, ...look(video, ...size)]
        const bitmap = await createImageBitmap(video).catch((e) => String(e))
        out[key + ' bitmap'] = typeof bitmap === 'string' ? bitmap : look(bitmap, ...size)
        video.pause()
        video.currentTime = 0.5
        await new Promise((done) => setTimeout(done, 700))
        out[key + ' paused'] = look(video, ...size)
      }
    return out
  })
  console.log('FOUND ' + JSON.stringify(found))
})
