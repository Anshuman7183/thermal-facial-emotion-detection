/** Nothing about the class leaves the browser, and nothing is kept in it. */
import { expect, test } from '@playwright/test'
import { answerForApi, CREW, expectTotals, openClip, startCounting } from './helpers'

test('while a video runs, only files are fetched and nothing is stored', async ({
  page,
  context,
  baseURL,
}) => {
  await answerForApi(page)
  const requests: { method: string; url: string; body: string | null }[] = []
  // The context also hears the requests of the worker.
  context.on('request', (request) => {
    requests.push({ method: request.method(), url: request.url(), body: request.postData() })
  })
  const sockets: string[] = []
  page.on('websocket', (socket) => sockets.push(socket.url()))

  await openClip(page)
  await startCounting(page)
  await expectTotals(page, { front: CREW, away: 0, unsure: 0 })
  await page.getByRole('button', { name: 'Pause' }).click()
  await page.getByRole('button', { name: 'Go on' }).click()
  await expect(page.getByText(/^The video has ended\./)).toBeVisible({ timeout: 60_000 })

  // The test must have seen the worker's own downloads, or it proves nothing.
  expect(requests.some(({ url }) => url.endsWith('.onnx'))).toBe(true)
  expect(requests.some(({ url }) => url.endsWith('.wasm'))).toBe(true)

  const site = new URL(baseURL ?? '').origin
  const wrong = requests.filter(({ method, url, body }) => {
    // The video itself is read from the browser's own memory.
    if (url.startsWith(`blob:${site}/`)) return false
    const { origin, search } = new URL(url)
    return method !== 'GET' || body !== null || origin !== site || search !== ''
  })
  expect(wrong).toEqual([])
  // The only thing the API hears is the footer's question whether it is awake.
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

test('the browser itself blocks an upload to another website', async ({ page }) => {
  await answerForApi(page)
  let arrived = false
  await page.route('https://example.com/**', (route) => {
    arrived = true
    return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' } })
  })
  await page.goto('/class-view')
  const result = await page.evaluate(() =>
    fetch('https://example.com/upload', { method: 'POST', body: 'picture' }).then(
      () => 'sent',
      () => 'blocked',
    ),
  )
  expect(result).toBe('blocked')
  expect(arrived).toBe(false)
})

test('the site sends its security rules', async ({ request }) => {
  const headers = (await request.get('/class-view')).headers()
  const policy = headers['content-security-policy'] ?? ''
  expect(policy).toContain("connect-src 'self';")
  expect(policy).toContain("script-src 'self' 'wasm-unsafe-eval';")
  expect(policy).not.toMatch(/'unsafe-(eval|inline)'/)
  expect(headers).toMatchObject({
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'permissions-policy': 'camera=(self), microphone=(), geolocation=()',
    'cross-origin-opener-policy': 'same-origin',
    'cross-origin-embedder-policy': 'require-corp',
  })
})

test('a missing model file is an error, not the home page', async ({ request }) => {
  for (const path of ['/models/missing.onnx', '/assets/missing.wasm', '/samples/missing.mp4']) {
    const response = await request.get(path)
    expect(response.status()).toBe(404)
    expect(await response.text()).not.toContain('<div id="root">')
  }
  const model = await request.head('/models/deimv2-wholebody34-n-901f2b00.onnx')
  expect(model.status()).toBe(200)
  expect(model.headers()['cache-control']).toContain('max-age=31536000')
})
