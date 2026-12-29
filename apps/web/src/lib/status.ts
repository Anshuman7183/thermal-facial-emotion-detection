/** Finds out if the API and database are awake, without ever showing an error while they start. */

export type Status = 'checking' | 'waking' | 'awake' | 'database-down' | 'not-answering' | 'not-set'

export const STATUS_TEXT: Record<Status, string> = {
  checking: 'Checking the API and database',
  waking: 'API and database waking up, this can take a minute',
  awake: 'API and database awake',
  'database-down': 'API awake, database not answering',
  'not-answering': 'API not answering right now. The rest of the site still works.',
  'not-set': 'API address not set',
}

const SHOW_WAKING_AFTER = 3_000
const RETRY_EVERY = 5_000
const GIVE_UP_AFTER = 180_000
const REQUEST_LIMIT = 30_000

/** `https://api.example/` and `https://api.example` must both ask `https://api.example/ready`. */
const withoutEndSlash = (address: string) => address.replace(/\/+$/, '')

async function askOnce(
  apiUrl: string,
  signal: AbortSignal,
): Promise<'awake' | 'database-down' | 'no-answer'> {
  try {
    const response = await fetch(`${withoutEndSlash(apiUrl)}/ready`, {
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
 * Reports the status until everything is awake, then stops.
 * It never asks again after that, so an open tab can't keep the free API awake.
 */
export async function watchStatus(
  apiUrl: string | undefined,
  report: (status: Status) => void,
  signal: AbortSignal,
): Promise<void> {
  if (!apiUrl) {
    report('not-set')
    return
  }
  const showWaking = setTimeout(() => {
    report('waking')
  }, SHOW_WAKING_AFTER)
  signal.addEventListener('abort', () => {
    clearTimeout(showWaking)
  })

  const stopped = () => signal.aborted
  const giveUpAt = Date.now() + GIVE_UP_AFTER
  while (!stopped()) {
    const answer = await askOnce(apiUrl, signal)
    if (stopped()) return
    clearTimeout(showWaking)
    if (answer === 'awake') {
      report('awake')
      return
    }
    if (Date.now() >= giveUpAt) {
      report(answer === 'no-answer' ? 'not-answering' : 'database-down')
      return
    }
    report('waking')
    await new Promise((resolve) => setTimeout(resolve, RETRY_EVERY))
  }
}
