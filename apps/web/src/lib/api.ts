/** Talks to our API. Wakes it first when needed, and never sends a change twice by accident. */
import { watchStatus } from './status'

/** Why something did not work, in words for the visitor. */
export class ApiProblem extends Error {
  /** The HTTP status, or 0 when there was no answer. */
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** The free API sleeps after 15 quiet minutes. */
const STAYS_AWAKE = 10 * 60_000
const REQUEST_LIMIT = 45_000
const TRIES = 3

/** When the API last gave an answer. */
let answeredAt = -Infinity

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

/** Null when there was no answer, or one that is not from our API. */
async function send(method: Method, path: string, body?: object) {
  try {
    const response = await fetch(`/api${path}`, {
      method,
      headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_LIMIT),
    })
    const answer: unknown = response.status === 204 ? null : await response.json()
    return { ok: response.ok, status: response.status, answer }
  } catch {
    return null
  }
}

function explanation(answer: unknown): string {
  const detail = answer && typeof answer === 'object' && 'detail' in answer ? answer.detail : null
  return typeof detail === 'string' ? detail : 'Something went wrong. Try again.'
}

export async function askApi<Answer>(
  method: Method,
  path: string,
  body?: object,
  onWaking?: () => void,
): Promise<Answer> {
  for (let tries = 1; ; tries++) {
    if (Date.now() - answeredAt > STAYS_AWAKE) {
      const status = await watchStatus((now) => {
        if (now === 'waking') onWaking?.()
      }, new AbortController().signal)
      if (status !== 'awake')
        throw new ApiProblem(0, 'The API is not answering right now. Try again in a few minutes.')
    }
    const response = await send(method, path, body)
    if (response) {
      answeredAt = Date.now()
      if (response.ok) return response.answer as Answer
      throw new ApiProblem(response.status, explanation(response.answer))
    }
    answeredAt = -Infinity
    // GET, PUT, PATCH and DELETE give the same result when they arrive twice. POST may not.
    if (method === 'POST')
      throw new ApiProblem(0, 'There was no answer, so it may have worked or not. Try again.')
    if (tries === TRIES)
      throw new ApiProblem(0, 'The API did not answer. Check the internet connection, then retry.')
  }
}
