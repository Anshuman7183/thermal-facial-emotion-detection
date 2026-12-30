import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const request = vi.fn<typeof fetch>()
const ready = () => Promise.resolve(Response.json({ status: 'ready', database: 'ok' }))
const asleep = () => Promise.reject(new TypeError('Failed to fetch'))
const loadingPage = () => Promise.resolve(new Response('<html>Starting</html>', { status: 502 }))

/** A new copy for each test, because it remembers when the API last answered. */
async function freshApi() {
  vi.resetModules()
  return import('./api')
}

const asked = () =>
  request.mock.calls.map(([url, options]) => `${options?.method ?? 'GET'} ${url as string}`)

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', request)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  request.mockReset()
})

describe('askApi', () => {
  it('waits until the API is awake, and says so, before it sends anything', async () => {
    const { askApi } = await freshApi()
    request.mockImplementationOnce(asleep).mockImplementationOnce(loadingPage)
    request.mockImplementationOnce(ready)
    request.mockImplementationOnce(() => Promise.resolve(Response.json([1])))
    const waking = vi.fn()
    const answer = askApi('PUT', '/lessons/1', { title: 'x' }, waking)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(await answer).toEqual([1])
    expect(waking).toHaveBeenCalled()
    expect(asked()).toEqual([
      'GET /api/ready',
      'GET /api/ready',
      'GET /api/ready',
      'PUT /api/lessons/1',
    ])
    expect(request.mock.calls[3]?.[1]).toMatchObject({
      body: '{"title":"x"}',
      headers: { 'Content-Type': 'application/json' },
    })
  })

  it('does not ask again if the API is awake when it just answered', async () => {
    const { askApi } = await freshApi()
    request.mockImplementation(ready)
    await askApi('GET', '/account')
    await askApi('GET', '/account')
    expect(asked()).toEqual(['GET /api/ready', 'GET /api/account', 'GET /api/account'])
  })

  it('sends a save again when the answer got lost', async () => {
    const { askApi } = await freshApi()
    request.mockImplementationOnce(ready).mockImplementationOnce(loadingPage)
    request.mockImplementationOnce(ready)
    request.mockImplementationOnce(() => Promise.resolve(new Response(null, { status: 204 })))
    expect(await askApi('PUT', '/lessons/1', {})).toBeNull()
    expect(asked().filter((line) => line.startsWith('PUT'))).toHaveLength(2)
  })

  it('never sends a sign-up twice', async () => {
    const { askApi } = await freshApi()
    request.mockImplementationOnce(ready).mockImplementation(asleep)
    await expect(askApi('POST', '/account', {})).rejects.toMatchObject({ status: 0 })
    expect(asked()).toEqual(['GET /api/ready', 'POST /api/account'])
  })

  it('gives up after three tries, and after three minutes of waiting', async () => {
    const { askApi } = await freshApi()
    request.mockImplementation((url) => ((url as string).endsWith('/ready') ? ready() : asleep()))
    await expect(askApi('GET', '/lessons')).rejects.toThrow('did not answer')
    expect(asked().filter((line) => line === 'GET /api/lessons')).toHaveLength(3)

    request.mockImplementation(asleep)
    const answer = expect(askApi('GET', '/lessons')).rejects.toThrow('not answering right now')
    await vi.advanceTimersByTimeAsync(190_000)
    await answer
  })

  it('passes on what the API says is wrong', async () => {
    const { askApi, ApiProblem } = await freshApi()
    request.mockImplementationOnce(ready)
    request.mockImplementationOnce(() =>
      Promise.resolve(Response.json({ detail: 'This username is taken.' }, { status: 409 })),
    )
    const problem = await askApi('POST', '/account', {}).catch((error: unknown) => error)
    expect(problem).toBeInstanceOf(ApiProblem)
    expect(problem).toMatchObject({ status: 409, message: 'This username is taken.' })
  })
})
