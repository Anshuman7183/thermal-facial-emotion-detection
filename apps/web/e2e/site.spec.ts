import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { answerForApi, API_STATUS } from './helpers'

const PAGES = [
  ['/', 'How far away can a camera still see a face?', 'Home'],
  ['/class-view', 'Class view', 'Class view'],
  ['/thermal-close-up', 'Thermal close-up', 'Thermal close-up'],
  ['/lessons', 'Lessons', 'Lessons'],
  ['/how-it-works', 'How it works', 'How it works'],
] as const

const slider = (page: Page) => page.getByRole('slider', { name: /Distance from the camera/ })
const pixels = (page: Page) => page.getByTestId('pixels')

test.beforeEach(async ({ page }) => {
  await answerForApi(page)
})

for (const [path, heading, name] of PAGES) {
  test(`${name} opens from its own address, fits the screen and is accessible`, async ({
    page,
  }) => {
    const problems: string[] = []
    page.on('pageerror', (error) => problems.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(message.text())
    })

    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
    await expect(page).toHaveTitle(new RegExp(`^${name} \\|`))
    await expect(page.getByRole('link', { name, exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await expect(page.getByRole('status')).toHaveText('API and database awake')

    const tooWide = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(tooWide).toBe(0)

    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' ')}`)).toEqual([])
    expect(problems).toEqual([])
  })
}

for (const path of ['/class-view', '/how-it-works']) {
  test(`${path} tells how the counts did against marks made by hand`, async ({ page }) => {
    await page.goto(path)
    const main = page.getByRole('main')
    await expect(main).toContainText('423 heads, in still pictures from 12 school classroom videos')
    await expect(main).toContainText('93% of the heads that face the front, but only 33% of')
    await expect(main).toContainText(
      'A student who looks down is mostly counted as facing the front.',
    )
    await expect(main).not.toContainText(/not been checked|nobody has checked|not recognised yet/i)
    await expect(main.getByRole('link', { name: 'See the full results' })).toHaveAttribute(
      'href',
      /\/blob\/main\/docs\/RESULTS\.md#class-view-is-it-right$/,
    )
  })
}

test('the menu reaches every page', async ({ page }) => {
  await page.goto('/')
  for (const [path, heading, name] of PAGES.toReversed()) {
    await page.getByRole('navigation').getByRole('link', { name, exact: true }).click()
    await expect(page).toHaveURL(path)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
  }
})

test('an unknown address shows a helpful page', async ({ page }) => {
  await page.goto('/nothing-here')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('There is no page here')
})

test('the slider works with the keyboard', async ({ page }) => {
  await page.goto('/')
  await expect(pixels(page)).toHaveText('52.8')
  await slider(page).focus()
  await page.keyboard.press('End')
  await expect(pixels(page)).toHaveText('6.6')
  await expect(slider(page)).toHaveAttribute(
    'aria-valuetext',
    '8.0 metres, 6.6 pixels across the face',
  )
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByTestId('metres')).toHaveText('7.9')
  await page.keyboard.press('Home')
  await expect(pixels(page)).toHaveText('52.8')
})

test('the slider works with a mouse or a finger', async ({ page, hasTouch }) => {
  await page.goto('/')
  await slider(page).scrollIntoViewIfNeeded()
  const box = await slider(page).boundingBox()
  if (!box) throw new Error('The slider is not on the page')
  const [x, y] = [box.x + box.width - 4, box.y + box.height / 2]
  if (hasTouch) await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
  await expect(pixels(page)).toHaveText('6.6')
})

test('the face and the slider are in view together', async ({ page }) => {
  await page.goto('/')
  const picture = await page.locator('canvas').boundingBox()
  const ruler = await slider(page).boundingBox()
  if (!picture || !ruler) throw new Error('The demo is not on the page')
  // 600 px leaves room for the bars of a phone browser.
  expect(ruler.y + ruler.height - picture.y).toBeLessThan(600)
})

test('the camera switch shows the 4K normal camera', async ({ page }) => {
  await page.goto('/')
  await slider(page).fill('8')
  await page.getByText('4K normal').click()
  await expect(page.getByRole('radio', { name: /4K normal/ })).toBeChecked()
  await expect(pixels(page)).toHaveText('51.4')
})

/** The picture as text, so two moments can be compared. */
const snapshot = (page: Page) =>
  page.locator('canvas').evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL())

test('the picture has one block for each camera pixel', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await slider(page).fill('8')
  await expect(pixels(page)).toHaveText('6.6')
  // Count the colour changes along the middle row, inside the 15 cm face.
  const blocks = await page.locator('canvas').evaluate((element) => {
    const canvas = element as HTMLCanvasElement
    const width = Math.round((canvas.height * 0.15) / 0.27)
    const left = Math.round((canvas.width - width) / 2)
    const row = canvas
      .getContext('2d')
      ?.getImageData(left, Math.round(canvas.height / 2), width, 1).data
    if (!row) throw new Error('No picture')
    let changes = 1
    for (let i = 4; i < row.length; i += 4) {
      if (row[i] !== row[i - 4] || row[i + 1] !== row[i - 3] || row[i + 2] !== row[i - 2]) changes++
    }
    return changes
  })
  expect(blocks).toBeGreaterThanOrEqual(6)
  expect(blocks).toBeLessThanOrEqual(8)
})

test('the face moves slightly, and can be held still', async ({ page }) => {
  await page.goto('/')
  const first = await snapshot(page)
  await expect.poll(() => snapshot(page)).not.toBe(first)
  await page.getByLabel('Hold the face still').check()
  const held = await snapshot(page)
  await page.waitForTimeout(500)
  expect(await snapshot(page)).toBe(held)
})

test('the face stays still for visitors who asked for less movement', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const first = await snapshot(page)
  await page.waitForTimeout(500)
  expect(await snapshot(page)).toBe(first)
})

test('the site works while the API is asleep', async ({ page }) => {
  await page.route(API_STATUS, (route) => route.abort())
  await page.goto('/')
  await expect(page.getByRole('status')).toHaveText(
    'API and database waking up, this can take a minute',
  )
  await slider(page).fill('3')
  await expect(pixels(page)).toHaveText('17.6')
})
