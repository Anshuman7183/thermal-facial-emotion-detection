/** The average of each group for each minute. It lives in memory only. */
import { NOBODY, type Totals } from './counting'

export interface Minute {
  /** 0 is the first minute. */
  minute: number
  frames: number
  sum: Totals
}

export function addFrame(minutes: Minute[], seconds: number, totals: Totals): Minute[] {
  const minute = Math.floor(seconds / 60)
  const old = minutes.find((m) => m.minute === minute) ?? { minute, frames: 0, sum: NOBODY }
  const updated: Minute = {
    minute,
    frames: old.frames + 1,
    sum: {
      front: old.sum.front + totals.front,
      away: old.sum.away + totals.away,
      unsure: old.sum.unsure + totals.unsure,
    },
  }
  return [...minutes.filter((m) => m.minute !== minute), updated].sort(
    (a, b) => a.minute - b.minute,
  )
}

export function average({ frames, sum }: Minute): Totals {
  return { front: sum.front / frames, away: sum.away / frames, unsure: sum.unsure / frames }
}
