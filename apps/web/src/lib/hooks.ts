import { useEffect, useState, useSyncExternalStore } from 'react'
import { watchStatus, type Status } from './status'

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)')

function onReducedMotionChange(tell: () => void) {
  const query = reducedMotion()
  query.addEventListener('change', tell)
  return () => {
    query.removeEventListener('change', tell)
  }
}

/** True when the visitor has asked their device for less movement. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(onReducedMotionChange, () => reducedMotion().matches)
}

export function usePageTitle(page: string) {
  useEffect(() => {
    document.title = `${page} | Thermal Facial Emotion Detection`
  }, [page])
}

export function useStatus(apiUrl: string | undefined): Status {
  const [status, setStatus] = useState<Status>('checking')
  useEffect(() => {
    const stop = new AbortController()
    void watchStatus(apiUrl, setStatus, stop.signal)
    return () => {
      stop.abort()
    }
  }, [apiUrl])
  return status
}
