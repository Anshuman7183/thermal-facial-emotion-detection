/** The thermal page, with the real model. The pictures are made up, or the two samples. */
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { answerForApi, expectAccessible } from './helpers'

const read = (name: string): unknown => JSON.parse(readFileSync(`src/thermal/${name}.json`, 'utf8'))

interface Case {
  style: string
  recipe: number[]
  box: number[]
  square: number[]
  scores: number[]
}
const cases = read('python-numbers') as Case[]
const tables = read('colour-tables') as Record<string, number[][]>
const results = read('results') as {
  emotions: string[]
  main: { accuracy: number; guess: number; people: { accuracy: number }[] }
  other: { main: { accuracy: number; people: { accuracy: number }[] } }
  step: { people_better: number }
  rough_tests: { change: string; accuracy: number }[]
  checks: Record<'strip' | 'outside' | 'random', { accuracy: number }>
  not_sure: { limit: number }
}

const percent = (share: number) => `${(share * 100).toFixed(0)}%`
const main = (page: Page) => page.getByRole('main')
const readIt = (page: Page) => main(page).getByRole('button', { name: 'Read the picture' })
const likely = (page: Page) => page.getByTestId('likely')
const isModel = (url: string) => /\.(onnx|wasm)$/.test(new URL(url).pathname)

/** The same made-up picture as in training/thermal-emotion/6_browser_numbers.py, as a PNG file. */
async function madeUp(page: Page, { style, recipe }: Case) {
  const url = await page.evaluate(
    ({ table, recipe: [a = 0, b = 0, c = 1] }) => {
      const canvas = document.createElement('canvas')
      canvas.width = 240
      canvas.height = 320
      const image = new ImageData(240, 320)
      for (let y = 0; y < 320; y++)
        for (let x = 0; x < 240; x++) {
          const odd = y % 7 === 0 && x % 5 === 0
          const place = (x * a + y * b + Math.floor((x * y) / c)) % 256
          const colour = odd ? [a * 6, b * 6, c * 6] : (table[place] ?? [])
          image.data.set([...colour, 255], (y * 240 + x) * 4)
        }
      canvas.getContext('2d')?.putImageData(image, 0, 0)
      return canvas.toDataURL('image/png')
    },
    { table: tables[style] ?? [], recipe },
  )
  const buffer = Buffer.from(url.split(',')[1] ?? '', 'base64')
  return { name: 'made-up.png', mimeType: 'image/png', buffer }
}

const choose = async (page: Page, file: Awaited<ReturnType<typeof madeUp>>) =>
  page.locator('input[type=file]').setInputFiles(file)

test.beforeEach(async ({ page }) => {
  await answerForApi(page)
})

test('the browser gives the same grey picture and the same scores as Python', async ({ page }) => {
  await page.goto('/thermal-close-up')
  for (const one of cases) {
    await choose(page, await madeUp(page, one))
    await expect(readIt(page)).toBeDisabled()
    const style = one.style === 'iceblue' ? 'Ice blue' : one.style.replace('-', ' ')
    await page.getByRole('radio', { name: new RegExp(`^${style}$`, 'i') }).check({ force: true })
    const [left, top, right, bottom] = one.box.map(String)
    await page.getByRole('slider', { name: 'Right edge' }).fill(right ?? '')
    await page.getByRole('slider', { name: 'Left edge' }).fill(left ?? '')
    await page.getByRole('slider', { name: 'Bottom edge' }).fill(bottom ?? '')
    await page.getByRole('slider', { name: 'Top edge' }).fill(top ?? '')
    await readIt(page).click()
    await expect(likely(page)).toBeVisible({ timeout: 45_000 })

    const seen = await page
      .getByRole('img', { name: /^What the model sees/ })
      .evaluate((element) => {
        const context = (element as HTMLCanvasElement).getContext('2d')
        const data = context?.getImageData(0, 0, 160, 160).data ?? []
        return Array.from({ length: Math.ceil((160 * 160) / 37) }, (_, i) => data[i * 37 * 4])
      })
    expect(seen).toEqual(one.square)
    for (const [i, emotion] of results.emotions.entries()) {
      const shown = await page.getByTestId(`score-${emotion}`).textContent()
      // Half a point is lost by rounding, and FP16 may differ a little between computers.
      expect(Math.abs(parseFloat(shown ?? '') - (one.scores[i] ?? 0) * 100)).toBeLessThan(2)
    }
    const top5 = Math.max(...one.scores)
    const name = results.emotions[one.scores.indexOf(top5)] ?? ''
    await expect(likely(page)).toHaveText(
      top5 < results.not_sure.limit ? 'Not sure' : `Most likely ${name}`,
    )
  }
})

test('the samples work, and a new box clears the old answer', async ({ page }) => {
  await page.goto('/thermal-close-up')
  const answers: string[] = []
  for (const name of ['Face with glasses', 'Face with sunglasses']) {
    await page.getByRole('button', { name: `Sample: ${name}` }).click()
    // Pressed at once, while the picture may still be opening.
    await readIt(page).click()
    await expect(likely(page)).toHaveText(/^(Not sure|Most likely \w+)$/, { timeout: 45_000 })
    await expect(page.getByRole('img', { name, exact: true })).toBeVisible()
    answers.push(await page.getByRole('list', { name: 'The five scores' }).innerText())
  }
  expect(answers[0]).not.toEqual(answers[1])
  await expectAccessible(page)

  const picture = page.getByTestId('picture')
  await picture.scrollIntoViewIfNeeded()
  const at = await picture.boundingBox()
  if (!at) throw new Error('No picture')
  await page.mouse.move(at.x + at.width * 0.25, at.y + at.height * 0.2)
  await page.mouse.down()
  await page.mouse.move(at.x + at.width * 0.75, at.y + at.height * 0.8, { steps: 4 })
  await page.mouse.up()
  await expect(likely(page)).toHaveCount(0)
  const left = Number(await page.getByRole('slider', { name: 'Left edge' }).inputValue())
  expect(Math.abs(left - 700 * 0.25)).toBeLessThan(6)

  await page.getByRole('button', { name: 'Remove it' }).click()
  await expect(picture).toHaveCount(0)
})

test('the picture stays in the browser, and the model comes only when it is needed', async ({
  page,
  context,
  baseURL,
}) => {
  const requests: { method: string; url: string; body: string | null }[] = []
  context.on('request', (request) => {
    requests.push({ method: request.method(), url: request.url(), body: request.postData() })
  })
  const sockets: string[] = []
  page.on('websocket', (socket) => sockets.push(socket.url()))

  await page.goto('/thermal-close-up')
  const [one] = cases
  if (!one) throw new Error('No case')
  await choose(page, await madeUp(page, one))
  await page.getByRole('radio', { name: 'Rainbow' }).check({ force: true })
  await page.waitForLoadState('networkidle')
  expect(requests.filter(({ url }) => isModel(url) || url.includes('/samples/'))).toEqual([])

  await readIt(page).click()
  await expect(likely(page)).toBeVisible({ timeout: 45_000 })
  // The test must have seen the worker's own downloads, or it proves nothing.
  const models = requests.filter(({ url }) => isModel(url)).map(({ url }) => new URL(url).pathname)
  expect(models).toHaveLength(2)
  expect(models.some((path) => path.startsWith('/models/thermal-emotion-'))).toBe(true)

  const site = new URL(baseURL ?? '').origin
  const wrong = requests.filter(({ method, url, body }) => {
    if (url.startsWith('data:')) return false
    const { origin, search } = new URL(url)
    return method !== 'GET' || body !== null || origin !== site || search !== ''
  })
  expect(wrong).toEqual([])
  const api = requests.map(({ url }) => new URL(url).pathname).filter((p) => p.startsWith('/api'))
  expect([...new Set(api)]).toEqual(['/api/ready'])
  expect(sockets).toEqual([])
  expect(await context.cookies()).toEqual([])
  const stored = await page.evaluate(async () => ({
    local: localStorage.length,
    session: sessionStorage.length,
    databases: (await indexedDB.databases()).length,
    caches: (await caches.keys()).length,
  }))
  expect(stored).toEqual({ local: 0, session: 0, databases: 0, caches: 0 })
})

test('a file that is not a picture, and a download that fails, are explained', async ({ page }) => {
  await page.goto('/thermal-close-up')
  await choose(page, { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('no picture') })
  await expect(page.getByRole('alert')).toContainText('This picture can’t be used')

  await page.route('**/models/*.onnx', (route) => route.abort())
  await page.getByRole('button', { name: 'Sample: Face with glasses' }).click()
  await readIt(page).click()
  await expect(page.getByRole('alert')).toContainText('The model did not download')
  await page.unroute('**/models/*.onnx')
  await readIt(page).click()
  await expect(likely(page)).toBeVisible({ timeout: 45_000 })
})

test('the scores on the page are the ones in the results file', async ({ page }) => {
  await page.goto('/thermal-close-up')
  const good = page.getByRole('region', { name: 'How good is it?' })
  await expect(good).toContainText(`${percent(results.main.accuracy)}right on people`)
  await expect(good).toContainText(`${percent(results.main.guess)}right by always guessing`)
  for (const [i, { accuracy }] of results.main.people.entries())
    await expect(
      good.getByRole('row', { name: new RegExp(`^${String(i + 1)} ${percent(accuracy)}`) }),
    ).toBeVisible()

  const steps = page.getByRole('region', { name: 'From our first model to this one' })
  for (const [i, { accuracy }] of results.other.main.people.entries()) {
    const now = percent(results.main.people[i]?.accuracy ?? 0)
    const row = new RegExp(`^${String(i + 1)} ${percent(accuracy)} ${now} ([+−]\\d+|0)$`)
    await expect(steps.getByRole('row', { name: row })).toBeVisible()
  }
  await expect(steps).toContainText(`Better for ${String(results.step.people_better)} of the 10`)
  await expect(steps).toContainText('These are rough tests.')
  for (const { change, accuracy } of results.rough_tests)
    await expect(steps.getByRole('listitem').filter({ hasText: change })).toContainText(
      percent(accuracy),
    )
  await expect(steps).toContainText('A clean check needs new people.')

  const cheating = page.getByRole('region', { name: 'Three ways to get a false score' })
  for (const { accuracy } of Object.values(results.checks))
    await expect(cheating).toContainText(percent(accuracy))
  const limits = page.getByRole('region', { name: 'What it can’t do' })
  await expect(limits).toContainText('only 10 people')
  await expect(limits).toContainText('A face doesn’t prove a feeling.')
})
