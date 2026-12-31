import { useEffect, useState, useSyncExternalStore } from 'react'
import { fullTitle, PAGES, type PagePath } from './pages'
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
    document.title = fullTitle(page)
  }, [page])
}

/** The title and description of a page with a fixed address. */
export function usePage(path: PagePath) {
  const { title, description } = PAGES[path]
  usePageTitle(title)
  useEffect(() => {
    document.querySelector('meta[name=description]')?.setAttribute('content', description)
  }, [description])
}

export function useStatus(): Status {
  const [status, setStatus] = useState<Status>('checking')
  useEffect(() => {
    const stop = new AbortController()
    void watchStatus(setStatus, stop.signal)
    return () => {
      stop.abort()
    }
  }, [])
  return status
}
