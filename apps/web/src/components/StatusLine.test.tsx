import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STATUS_TEXT } from '../lib/status'
import { StatusLine } from './StatusLine'

const API = 'http://api.test'
const request = vi.fn<typeof fetch>()

const answer = (status: number, body: unknown) => () =>
  Promise.resolve(new Response(JSON.stringify(body), { status }))
const ready = answer(200, { status: 'ready', database: 'ok' })
const databaseDown = answer(503, { status: 'unavailable', database: 'unreachable' })
const noConnection = () => Promise.reject(new TypeError('Failed to fetch'))

/** Move the clock and let the waiting promises finish. */
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', request)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  request.mockReset()
})

describe('StatusLine', () => {
  it('says awake when the API and database answer, then never asks again', async () => {
    request.mockImplementation(ready)
    render(<StatusLine apiUrl={API} />)
    expect(screen.getByRole('status')).toHaveTextContent(STATUS_TEXT.checking)
    await wait(0)
    expect(screen.getByRole('status')).toHaveTextContent('API and database awake')
    await wait(60 * 60 * 1000)
    expect(request).toHaveBeenCalledTimes(1)
    expect(request.mock.calls[0]?.[0]).toBe('http://api.test/ready')
  })

  it('asks the right address when the setting ends in a slash', async () => {
    request.mockImplementation(ready)
    render(<StatusLine apiUrl={`${API}/`} />)
    await wait(0)
    expect(request.mock.calls[0]?.[0]).toBe('http://api.test/ready')
  })

  it('says waking up when the API is slow, not an error', async () => {
    request.mockImplementation(() => new Promise(() => undefined))
    render(<StatusLine apiUrl={API} />)
    await wait(2_900)
    expect(screen.getByRole('status')).toHaveTextContent(STATUS_TEXT.checking)
    await wait(200)
    expect(screen.getByRole('status')).toHaveTextContent('waking up, this can take a minute')
  })

  it('goes from waking up to awake', async () => {
    request.mockImplementationOnce(noConnection)
    request.mockImplementationOnce(() =>
      Promise.resolve(new Response('<html>Starting</html>', { status: 503 })),
    )
    request.mockImplementation(ready)
    render(<StatusLine apiUrl={API} />)
    await wait(0)
    expect(screen.getByRole('status')).toHaveTextContent(STATUS_TEXT.waking)
    await wait(5_000)
    expect(screen.getByRole('status')).toHaveTextContent(STATUS_TEXT.waking)
    await wait(5_000)
    expect(screen.getByRole('status')).toHaveTextContent(STATUS_TEXT.awake)
  })

  it('stops asking after three minutes without an answer', async () => {
    request.mockImplementation(noConnection)
    render(<StatusLine apiUrl={API} />)
    await wait(190_000)
    expect(screen.getByRole('status')).toHaveTextContent('API not answering right now')
    const asked = request.mock.calls.length
    await wait(600_000)
    expect(request).toHaveBeenCalledTimes(asked)
  })

  it('says so when only the database is down', async () => {
    request.mockImplementation(databaseDown)
    render(<StatusLine apiUrl={API} />)
    await wait(190_000)
    expect(screen.getByRole('status')).toHaveTextContent('API awake, database not answering')
  })

  it('stops asking when the page closes', async () => {
    request.mockImplementation(noConnection)
    const { unmount } = render(<StatusLine apiUrl={API} />)
    await wait(0)
    unmount()
    await wait(60_000)
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('makes no request when the API address is not set', async () => {
    render(<StatusLine apiUrl={undefined} />)
    await wait(0)
    expect(screen.getByRole('status')).toHaveTextContent(STATUS_TEXT['not-set'])
    expect(request).not.toHaveBeenCalled()
  })
})
