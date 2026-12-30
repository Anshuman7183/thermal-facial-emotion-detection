/** The report and saved lessons. The tests answer for the API; lessons-real.spec.ts uses a real one. */
import { readFile } from 'node:fs/promises'
import { expect, test, type Page, type Route } from '@playwright/test'
import {
  answerForApi,
  API_STATUS,
  CREW,
  expectAccessible,
  expectTotals,
  openClip,
  startCounting,
} from './helpers'

const main = (page: Page) => page.getByRole('main')
const button = (page: Page, name: string) => main(page).getByRole('button', { name, exact: true })

const ID = '0b8f5a54-7c1e-4b57-9a43-2f2f6a1d9e10'
const HEAD = {
  id: ID,
  title: 'Fractions',
  source: 'video',
  started_at: '2026-12-30T09:00:00Z',
  duration_seconds: 120,
}
const MINUTE = { frames: 30, heads_found: 300, facing_front: 200, turned_away: 90, unclear: 10 }
const LESSON = {
  ...HEAD,
  note: 'Group work',
  minutes: [
    { minute: 0, ...MINUTE },
    { minute: 1, ...MINUTE },
  ],
}

const signedInAs = (page: Page, username: string | null) =>
  page.route('**/api/account', (route) => route.fulfill({ json: { username } }))
const signedOut = (route: Route) =>
  route.fulfill({ status: 401, json: { detail: 'Your session has ended. Sign in again.' } })

/** Counts the clip with seven astronauts until its end, and opens the report. */
async function countAndSeeTheLesson(page: Page) {
  await openClip(page)
  await startCounting(page)
  await expectTotals(page, { front: CREW, away: 0, unsure: 0 })
  await button(page, 'Stop').click()
  await button(page, 'See the lesson').click()
  await expect(page).toHaveURL('/lessons/new')
}

test.beforeEach(async ({ page }) => {
  await answerForApi(page)
})

test.describe('the example lesson', () => {
  test('shows a whole report at once, marked as sample data', async ({ page }) => {
    await page.goto('/lessons')
    await main(page).getByRole('link', { name: 'open the example lesson' }).click()
    await expect(page).toHaveURL('/lessons/example')
    await expect(main(page).getByText('Sample data', { exact: true })).toBeVisible()
    await expect(page.getByTestId('length')).toHaveText('40 minutes')
    await expect(page.getByTestId('average-heads')).toHaveText('28.3')
    await expect(page.getByTestId('minute-bar')).toHaveCount(40)
    await expect(main(page)).toContainText(
      'turned heads are often counted as facing the front. How we tested it',
    )
    await expect(main(page).getByText(/^Look at minute \d+$/)).toHaveText([
      'Look at minute 13',
      'Look at minute 27',
      'Look at minute 34',
    ])
    await expect(button(page, 'Save the lesson')).toHaveCount(0)
    await expectAccessible(page)
  })

  test('a bar shows its own numbers under a finger or a mouse', async ({ page, hasTouch }) => {
    await page.goto('/lessons/example')
    const bar = page.getByTestId('minute-bar').nth(12)
    await bar.scrollIntoViewIfNeeded()
    const box = await bar.boundingBox()
    if (!box) throw new Error('The bar is not on the page')
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
    if (hasTouch) await page.touchscreen.tap(x, y)
    else await page.mouse.move(x, y)
    await expect(main(page).getByText('Minute 13', { exact: true })).toBeVisible()
  })

  test('downloads as a table that says "Sample data"', async ({ page }) => {
    await page.goto('/lessons/example')
    await main(page).getByLabel('A short note for yourself').fill('=HYPERLINK("https://x.test")')
    const waiting = page.waitForEvent('download')
    await button(page, 'Download as CSV').click()
    const file = await waiting
    expect(file.suggestedFilename()).toMatch(/sample.*\.csv$/i)
    const rows = (await readFile(await file.path(), 'utf8')).trimEnd().split('\r\n')
    expect(rows[0]).toContain('"Sample data"')
    expect(rows.filter((row) => /^\d+,.*"Sample data"$/.test(row))).toHaveLength(40)
    // A note that looks like a formula stays text.
    expect(rows.find((row) => row.startsWith('"Note"'))).toBe(
      `"Note","'=HYPERLINK(""https://x.test"")"`,
    )
  })

  test('prints on white paper, with the note and without buttons', async ({ page }) => {
    await page.goto('/lessons/example')
    await main(page).getByLabel('A short note for yourself').fill('Group work from minute 12')
    // A real print window would stop the test.
    await page.evaluate(() => {
      window.print = () => {
        document.title = 'printed'
      }
    })
    await button(page, 'Print').click()
    await expect(page).toHaveTitle('printed')

    await page.emulateMedia({ media: 'print' })
    await expect(main(page).getByText('Sample data', { exact: true })).toBeVisible()
    await expect(
      main(page).getByRole('paragraph').filter({ hasText: 'Group work from minute 12' }),
    ).toBeVisible()
    for (const name of ['Print', 'Download as CSV', 'Show the numbers as a table'])
      await expect(button(page, name)).toBeHidden()
    await expect(page.getByRole('navigation')).toBeHidden()
    await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  })
})

test('a report needs no account and no API', async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort())
  await countAndSeeTheLesson(page)
  await expect(page.getByTestId('average-heads')).toHaveText('7.0')
  await expect(page.getByTestId('share-front')).toHaveText('100%')
  await expect(main(page)).toContainText('This lesson isn’t saved.')
  // Far too short to compare minutes with each other.
  await expect(main(page)).not.toContainText('Minutes to look at')
  await expectAccessible(page)

  const waiting = page.waitForEvent('download')
  await button(page, 'Download as CSV').click()
  const csv = await readFile(await (await waiting).path(), 'utf8')
  expect(csv).toContain('"Counted"')
  expect(csv).not.toContain('Sample data')

  // It stays while you look at other pages, and is gone after a reload.
  await page.getByRole('navigation').getByRole('link', { name: 'Lessons' }).click()
  await main(page).getByRole('link', { name: 'Open it' }).click()
  await expect(page.getByTestId('average-heads')).toHaveText('7.0')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('There is no lesson here yet')
})

test('only Save sends something: the totals, the name and the note', async ({ page }) => {
  const sent: { what: string; body: unknown }[] = []
  page.on('request', (request) => {
    const { pathname } = new URL(request.url())
    if (request.method() !== 'GET')
      sent.push({ what: `${request.method()} ${pathname}`, body: request.postDataJSON() })
  })
  await page.route('**/api/lessons/*', (route) =>
    route.fulfill({ status: 201, json: { ...LESSON, title: 'My lesson' } }),
  )
  await page.route('**/api/account/sign-in', (route) =>
    route.fulfill({ json: { username: 'teacher' } }),
  )

  await countAndSeeTheLesson(page)
  await main(page).getByLabel('Name of the lesson').fill('My lesson')
  await main(page).getByLabel('A short note for yourself').fill('Short clip')
  expect(sent).toEqual([])

  // Nobody is signed in, so the page asks for that first and keeps the lesson.
  await button(page, 'Save the lesson').click()
  await expect(main(page)).toContainText('Sign in to save.')
  expect(sent).toEqual([])
  await main(page).getByLabel('Username').fill('teacher')
  await main(page).getByLabel('Password').fill('only for this test')
  await signedInAs(page, 'teacher')
  await button(page, 'Sign in').click()
  await expect(page).toHaveURL(/\/lessons\/[0-9a-f-]{36}$/)

  expect(sent.map(({ what }) => what)).toEqual([
    'POST /api/account/sign-in',
    `PUT /api${new URL(page.url()).pathname}`,
  ])
  const saved = sent[1]?.body as Record<string, unknown> & { minutes: Record<string, number>[] }
  expect(Object.keys(saved).sort()).toEqual([
    'duration_seconds',
    'minutes',
    'note',
    'source',
    'started_at',
    'title',
  ])
  expect(saved).toMatchObject({ title: 'My lesson', note: 'Short clip', source: 'video' })
  expect(saved.minutes).toHaveLength(1)
  const [first = {}] = saved.minutes
  expect(Object.keys(first).sort()).toEqual([
    'facing_front',
    'frames',
    'heads_found',
    'minute',
    'turned_away',
    'unclear',
  ])
  expect(first.heads_found).toBe(CREW * (first.frames ?? 0))
})

test('while the API wakes up, the page says so and then goes on by itself', async ({ page }) => {
  let tries = 0
  await page.route(API_STATUS, (route) => {
    tries++
    // Render shows a page of its own while it starts the API.
    return tries <= 2
      ? route.fulfill({ status: 503, contentType: 'text/html', body: '<p>Starting</p>' })
      : route.fulfill({ json: { status: 'ready', database: 'ok' } })
  })
  await signedInAs(page, 'teacher')
  await page.route('**/api/lessons', (route) => route.fulfill({ json: [HEAD] }))
  await page.goto('/lessons')
  await expect(main(page)).toContainText('The API is waking up. This can take a minute.')
  await expect(main(page).getByRole('link', { name: 'Fractions' })).toBeVisible({ timeout: 30_000 })
  await expect(main(page)).toContainText('You are signed in as teacher.')
  await expectAccessible(page)
})

test('when the session has ended, the changes stay and a new sign-in saves them', async ({
  page,
}) => {
  await signedInAs(page, 'teacher')
  let isOver = true
  const changes: unknown[] = []
  await page.route(`**/api/lessons/${ID}`, (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: LESSON })
    if (isOver) return signedOut(route)
    changes.push(route.request().postDataJSON())
    return route.fulfill({ json: { ...LESSON, title: 'New name' } })
  })
  await page.route('**/api/account/sign-in', (route) => {
    isOver = false
    return route.fulfill({ json: { username: 'teacher' } })
  })

  await page.goto(`/lessons/${ID}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fractions')
  await main(page).getByLabel('Name of the lesson').fill('New name')
  await button(page, 'Save the changes').click()
  await expect(page.getByRole('alert')).toHaveText('Your session has ended. Sign in again.')
  await expect(main(page).getByLabel('Name of the lesson')).toHaveValue('New name')
  await expectAccessible(page)

  await main(page).getByLabel('Username').fill('teacher')
  await main(page).getByLabel('Password').fill('only for this test')
  await button(page, 'Sign in').click()
  await expect(main(page).getByRole('status')).toHaveText('Saved.')
  expect(changes).toEqual([{ title: 'New name', note: 'Group work' }])
})

test('on the Lessons page, an ended session brings the sign-in form back', async ({ page }) => {
  await signedInAs(page, 'teacher')
  await page.route('**/api/lessons', (route) => route.fulfill({ json: [HEAD] }))
  await page.route(`**/api/lessons/${ID}`, signedOut)
  await page.goto('/lessons')
  await button(page, 'Delete Fractions').click()
  await button(page, 'Yes, delete it').click()
  await expect(main(page).getByRole('heading', { name: 'Sign in' })).toBeVisible()
  // Nothing of the account stays on the screen.
  await expect(main(page)).not.toContainText('Fractions')
  await expect(main(page)).not.toContainText('teacher')
})

test('a lesson that is not yours or does not exist gives a clear message', async ({ page }) => {
  await signedInAs(page, 'teacher')
  await page.route(`**/api/lessons/${ID}`, (route) =>
    route.fulfill({ status: 404, json: { detail: 'There is no lesson here.' } }),
  )
  await page.goto(`/lessons/${ID}`)
  await expect(page.getByRole('alert')).toHaveText('There is no lesson here.')
  await expect(main(page).getByRole('link', { name: 'Go to all lessons' })).toBeVisible()
})

test('every sign-in form is accessible and says what is wrong', async ({ page }) => {
  await page.route('**/api/account', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 409, json: { detail: 'This username is taken.' } })
      : route.fulfill({ json: { username: null } }),
  )
  await page.goto('/lessons')
  await expect(main(page).getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await expectAccessible(page)
  await button(page, 'I forgot my password').click()
  await expectAccessible(page)
  await button(page, 'Create an account').click()
  await expect(main(page)).toContainText('without the password and that code, the account is lost')
  await main(page).getByLabel('Username').fill('teacher')
  await main(page).getByLabel('Password').fill('only for this test')
  await button(page, 'Create an account').click()
  await expect(page.getByRole('alert')).toHaveText('This username is taken.')
  await expectAccessible(page)
})
