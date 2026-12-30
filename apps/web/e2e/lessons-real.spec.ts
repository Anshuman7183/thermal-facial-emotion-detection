/**
 * The whole path with a real API and database: in CI with an empty database, and by hand on the
 * live site. It makes its own account and deletes it again.
 */
import { randomBytes } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { expectAccessible, startCounting } from './helpers'

test.skip(process.env.REAL_API !== '1', 'Needs a running API. See the README.')
// A trace would hold the password.
test.use({ trace: 'off' })

test('an account and a lesson, from the first click to the last', async ({ page, baseURL }) => {
  // The free API can need a minute to wake up.
  test.setTimeout(240_000)
  const username = `test-${randomBytes(6).toString('hex')}`
  let password = randomBytes(18).toString('base64url')
  const main = page.getByRole('main')
  const button = (name: string) => main.getByRole('button', { name, exact: true })
  const recoveryCode = () => page.getByTestId('recovery-code').innerText()

  try {
    // An account.
    await page.goto('/lessons')
    await button('Create an account').click({ timeout: 120_000 })
    await main.getByLabel('Username').fill(username)
    await main.getByLabel('Password').fill(password)
    await button('Create an account').click()
    await expect(page.getByTestId('recovery-code')).toHaveText(/^([A-Z0-9]{4}[ -]?){6}$/i)
    const code = await recoveryCode()
    await expectAccessible(page)
    await button('I have kept the code').click()
    await expect(main).toContainText('Nothing saved yet.')

    // The cookie can't be read by scripts, and goes to no other site.
    const [cookie, ...others] = await page.context().cookies()
    const isOnline = baseURL?.startsWith('https:') ?? false
    expect(others).toEqual([])
    expect(cookie).toMatchObject({
      name: isOnline ? '__Host-session' : 'session',
      httpOnly: true,
      secure: isOnline,
      sameSite: 'Lax',
      path: '/',
    })
    const days = ((cookie?.expires ?? 0) - Date.now() / 1000) / 86_400
    expect(days).toBeGreaterThan(6.9)
    expect(days).toBeLessThan(7.1)

    // A lesson from a sample clip.
    await main.getByRole('link', { name: 'Count a lesson' }).click()
    await button('Small class')
      .or(main.getByRole('button', { name: /^Small class/ }))
      .click()
    await startCounting(page)
    await expect
      .poll(async () => Number(await page.getByTestId('heads').textContent()), { timeout: 60_000 })
      .toBeGreaterThan(3)
    await button('Stop').click()
    await button('See the lesson').click()
    await expect(main).toContainText('This lesson isn’t saved.')
    const heads = await page.getByTestId('average-heads').innerText()
    const front = await page.getByTestId('share-front').innerText()
    await main.getByLabel('Name of the lesson').fill('Test lesson')
    await button('Save the lesson').click()
    await expect(page).toHaveURL(/\/lessons\/[0-9a-f-]{36}$/)
    await expect(main).toContainText('Saved.')

    // It is still there after a reload, with the same numbers.
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Test lesson')
    await expect(page.getByTestId('average-heads')).toHaveText(heads)
    await expect(page.getByTestId('share-front')).toHaveText(front)
    await expectAccessible(page)

    // A new name and a note.
    await main.getByLabel('Name of the lesson').fill('Renamed lesson')
    await main.getByLabel('A short note for yourself').fill('Fractions, group work at the end')
    await button('Save the changes').click()
    await expect(main).toContainText('Saved.')
    await main.getByRole('link', { name: 'All lessons' }).click()
    await expectAccessible(page)
    await main.getByRole('link', { name: 'Renamed lesson' }).click()
    await expect(main.getByLabel('A short note for yourself')).toHaveValue(
      'Fractions, group work at the end',
    )

    // Deleting asks first.
    await button('Delete Renamed lesson').click()
    await button('Keep it').click()
    await button('Delete Renamed lesson').click()
    await button('Yes, delete it').click()
    await expect(page).toHaveURL('/lessons')
    await expect(main).toContainText('Nothing saved yet.')

    // Signing out ends the session, and a wrong password doesn't start a new one.
    await button('Sign out').click()
    await main.getByLabel('Username').fill(username)
    await main.getByLabel('Password').fill(`${password}x`)
    await button('Sign in').click()
    await expect(page.getByRole('alert')).toHaveText('The username or the password is wrong.')

    // The recovery code sets a new password, once.
    password = randomBytes(18).toString('base64url')
    await button('I forgot my password').click()
    await main.getByLabel('Username').fill(username)
    await main.getByLabel('Recovery code').fill(code)
    await main.getByLabel('New password', { exact: true }).fill(password)
    await button('Set a new password').click()
    await expect(page.getByTestId('recovery-code')).not.toHaveText(code)
    await button('I have kept the code').click()

    // Deleting the account needs the password.
    await main.getByText('Delete the account', { exact: true }).click()
    await main.getByLabel('Password', { exact: true }).fill(password)
    await button('Delete the account and all lessons').click()
    await button('Sign in').waitFor()
    await main.getByLabel('Username').fill(username)
    await main.getByLabel('Password').fill(password)
    await button('Sign in').click()
    await expect(page.getByRole('alert')).toHaveText('The username or the password is wrong.')
  } finally {
    // Leaves nothing behind when a step above failed. Without an account this changes nothing.
    const send = (path: string, data: object) =>
      page.request.post(`/api/account${path}`, { data, headers: { origin: baseURL ?? '' } })
    await send('/sign-in', { username, password })
    await send('/delete', { password })
    expect((await send('/sign-in', { username, password })).status()).toBe(403)
  }
})
