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

test('TEMPORARY: where WebKit loses the picture', async ({ page }) => {
  test.skip(test.info().project.name !== 'webkit')
  const { readdirSync } = await import('node:fs')
  const worker = readdirSync('dist/assets').find((name) => /^worker-.*\.js$/.test(name)) ?? ''
  await page.route('**/crew.jpg', (route) =>
    route.fulfill({ path: 'e2e/pictures/nasa-sts125-crew.jpg', contentType: 'image/jpeg' }),
  )
  await openClip(page, CREW_CLIP)
  await page.waitForTimeout(3000)
  const found = await page.evaluate(async (name) => {
    /* eslint-disable */
    const out: Record<string, unknown> = {}
    const mean = (canvas: any) => {
      const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
      let sum = 0
      for (let i = 0; i < data.length; i += 4) sum += data[i]
      return sum / (data.length / 4)
    }
    const small = (source: any) => {
      const canvas = new OffscreenCanvas(100, 100)
      canvas.getContext('2d')!.drawImage(source, 0, 0, source.width, source.height, 0, 0, 100, 100)
      return mean(canvas)
    }
    const shown = document.querySelector('main canvas') as HTMLCanvasElement
    out.shown = [shown.width, shown.height, mean(shown)]
    const picture = await createImageBitmap(await (await fetch('/crew.jpg')).blob())
    out.picture = [picture.width, picture.height, small(picture)]
    const canvas = document.createElement('canvas')
    canvas.width = picture.width
    canvas.height = picture.height
    canvas.getContext('2d')!.drawImage(picture, 0, 0)
    const fromCanvas = await createImageBitmap(canvas)
    out.fromCanvas = small(fromCanvas)
    const pixels = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
    const fromPixels = await createImageBitmap(pixels)
    const engine = new Worker('/assets/' + name, { type: 'module' })
    const ask = (message: any, move: any[] = []) =>
      new Promise<any>((resolve) => {
        engine.onmessage = ({ data }) => data.type !== 'progress' && resolve(data)
        engine.postMessage(message, move)
      })
    out.load = await ask({ type: 'load' })
    const options = { type: 'read', size: 'small', board: 0, area: null }
    for (const [key, frame] of Object.entries({ picture, fromCanvas, fromPixels })) {
      const { reading, problem } = await ask({ ...options, frame }, [frame])
      out['read ' + key] = problem ?? [reading.totals, reading.maybeHeads.length]
    }
    return out
  }, worker)
  console.log('FOUND ' + JSON.stringify(found))
})
