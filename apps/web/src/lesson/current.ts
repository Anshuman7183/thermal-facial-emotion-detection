/** The lesson that was just counted. It lives in memory only, so a reload removes it. */
import { useSyncExternalStore } from 'react'
import type { Lesson } from './lesson'

let current: Lesson | null = null
const listeners = new Set<() => void>()

export function setCurrentLesson(lesson: Lesson | null) {
  current = lesson
  listeners.forEach((tell) => {
    tell()
  })
}

function subscribe(tell: () => void) {
  listeners.add(tell)
  return () => {
    listeners.delete(tell)
  }
}

export const useCurrentLesson = () => useSyncExternalStore(subscribe, () => current)
