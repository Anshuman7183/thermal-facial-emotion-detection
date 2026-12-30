/** One lesson: class totals for each minute, a title and a note. Nothing about one student. */
import type { Minute } from '../engine/minutes'
import type { Source, State } from '../engine/session'

export type LessonSource = 'sample' | 'video' | 'webcam'

export interface LessonHead {
  /** Made by the browser, so saving the same lesson twice can't make two. */
  id: string
  title: string
  source: LessonSource
  startedAt: string
  seconds: number
}

export interface Lesson extends LessonHead {
  note: string
  minutes: Minute[]
}

/** The same limits as in services/api/app/lessons.py. */
export const LONGEST_TITLE = 100
export const LONGEST_NOTE = 2_000
export const MOST_MINUTES = 300

export const SOURCE_NAME: Record<LessonSource, string> = {
  sample: 'Sample clip',
  video: 'Video file',
  webcam: 'Webcam',
}

const SOURCES: Record<Source, LessonSource> = { file: 'video', webcam: 'webcam', sample: 'sample' }

export const dateAndTime = (time: string) =>
  new Date(time).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })

export function lengthInWords(seconds: number): string {
  const amount = (n: number, name: string) => `${String(n)} ${name}${n === 1 ? '' : 's'}`
  if (seconds < 60) return amount(Math.round(seconds), 'second')
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return amount(minutes, 'minute')
  const hours = amount(Math.floor(minutes / 60), 'hour')
  return minutes % 60 === 0 ? hours : `${hours} ${amount(minutes % 60, 'minute')}`
}

/** The last run of the class view as a lesson, or null when nothing was counted. */
export function lessonOf({ run, minutes }: Pick<State, 'run' | 'minutes'>): Lesson | null {
  if (!run || minutes.length === 0) return null
  const source = SOURCES[run.source]
  return {
    id: run.id,
    title: `${source === 'sample' ? 'Sample clip' : 'Lesson'}, ${dateAndTime(run.startedAt)}`,
    note: '',
    source,
    startedAt: run.startedAt,
    seconds: Math.floor(run.seconds),
    minutes,
  }
}
