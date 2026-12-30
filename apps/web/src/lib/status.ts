/** Finds out if the API and database are awake, without ever showing an error while they start. */

export type Status = 'checking' | 'waking' | 'awake' | 'database-down' | 'not-answering'

export const STATUS_TEXT: Record<Status, string> = {
  checking: 'Checking the API and database',
  waking: 'API and database waking up, this can take a minute',
  awake: 'API and database awake',
  'database-down': 'API awake, database not answering',
  'not-answering': 'API not answering right now. The rest of the site still works.',
}

const SHOW_WAKING_AFTER = 3_000
const RETRY_EVERY = 5_000
const GIVE_UP_AFTER = 180_000
const REQUEST_LIMIT = 30_000

/** Our own address. Vercel sends everything under /api on to the API on Render. */
const READY = '/api/ready'

async function askOnce(signal: AbortSignal): Promise<'awake' | 'database-down' | 'no-answer'> {
  try {
    const response = await fetch(READY, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_LIMIT)]),
    })
    const body = (await response.json()) as { database?: unknown } | null
    if (typeof body?.database !== 'string') return 'no-answer'
    return body.database === 'ok' ? 'awake' : 'database-down'
  } catch {
    // While Render starts the API there is no answer, or a page that is not ours.
    return 'no-answer'
  }
}

/**
 * Reports the status until everything is awake, then stops and gives the last status.
 * It never asks again after that, so an open tab can't keep the free API awake.
 */
export async function watchStatus(
  report: (status: Status) => void,
  signal: AbortSignal,
): Promise<Status> {
  const showWaking = setTimeout(() => {
    report('waking')
  }, SHOW_WAKING_AFTER)
  signal.addEventListener('abort', () => {
    clearTimeout(showWaking)
  })

  const stopped = () => signal.aborted
  const giveUpAt = Date.now() + GIVE_UP_AFTER
  while (!stopped()) {
    const answer = await askOnce(signal)
    if (stopped()) break
    clearTimeout(showWaking)
    if (answer === 'awake') {
      report('awake')
      return 'awake'
    }
    if (Date.now() >= giveUpAt) {
      const last = answer === 'no-answer' ? 'not-answering' : 'database-down'
      report(last)
      return last
    }
    report('waking')
    await new Promise((resolve) => setTimeout(resolve, RETRY_EVERY))
  }
  return 'not-answering'
}
