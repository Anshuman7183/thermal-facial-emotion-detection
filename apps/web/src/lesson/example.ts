/** A lesson with made-up numbers, so a visitor can see a report at once. Always "Sample data". */
import type { Minute } from '../engine/minutes'
import type { Lesson } from './lesson'

const FRAMES = 30
/** Minutes in which fewer of the made-up heads face the front. */
const LOW: Record<number, number> = { 11: 0.52, 12: 0.44, 25: 0.55, 26: 0.5, 33: 0.58 }

function madeUpMinute(minute: number): Minute {
  // Slow waves instead of chance, so the example is the same for everybody.
  const heads = Math.round((28 + 1.6 * Math.sin(minute / 4)) * FRAMES)
  const front = Math.round(heads * (LOW[minute] ?? 0.75 + 0.05 * Math.sin(minute * 1.7)))
  const unsure = Math.round(heads * (0.07 + 0.02 * Math.cos(minute)))
  return { minute, frames: FRAMES, sum: { front, away: heads - front - unsure, unsure } }
}

export const EXAMPLE: Lesson = {
  id: 'example',
  title: 'Example lesson',
  note: 'This is where your own note goes, for example: from minute 12 we worked in groups.',
  source: 'sample',
  startedAt: '2026-12-30T09:00:00.000Z',
  seconds: 40 * 60,
  minutes: Array.from({ length: 40 }, (_, minute) => madeUpMinute(minute)),
}
