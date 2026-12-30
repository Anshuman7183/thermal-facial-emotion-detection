import { useCallback, useState } from 'react'
import { ApiProblem } from '../lib/api'

export interface Task {
  busy: boolean
  waking: boolean
  problem: string | null
  /** Runs one piece of work with the API. Gives null when it did not work. */
  run: <T>(work: (onWaking: () => void) => Promise<T>) => Promise<{ result: T } | null>
}

const REST = { busy: false, waking: false, problem: null }

interface Options {
  startsBusy?: boolean
  /** Called when the API says that the sign-in has ended. */
  onSignedOut?: () => void
}

/** Keeps track of work with the API, so a page can say what is going on. */
export function useTask({ startsBusy = false, onSignedOut }: Options = {}): Task {
  const [state, setState] = useState<Omit<Task, 'run'>>({ ...REST, busy: startsBusy })
  const run = useCallback(
    async <T,>(work: (onWaking: () => void) => Promise<T>) => {
      setState({ ...REST, busy: true })
      try {
        const result = await work(() => {
          setState({ ...REST, busy: true, waking: true })
        })
        setState(REST)
        return { result }
      } catch (error) {
        const problem = error instanceof ApiProblem ? error.message : 'Something went wrong.'
        setState({ ...REST, problem })
        if (error instanceof ApiProblem && error.status === 401) onSignedOut?.()
        return null
      }
    },
    [onSignedOut],
  )
  return { ...state, run }
}

export function TaskStatus({ task, doing = 'One moment.' }: { task: Task; doing?: string }) {
  return (
    <>
      <p aria-live="polite" className={task.busy ? 'mt-4' : ''}>
        {task.waking
          ? 'The API is waking up. This can take a minute. Please keep this page open.'
          : task.busy && doing}
      </p>
      {task.problem && (
        <p role="alert" className="mt-4 border-l-3 border-ink pl-5 font-bold">
          {task.problem}
        </p>
      )}
    </>
  )
}
