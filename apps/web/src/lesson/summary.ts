/** What the report says about a lesson. Only class totals go in, and only class totals come out. */
import { headsIn, NOBODY, type Totals } from '../engine/counting'
import type { Minute } from '../engine/minutes'

export interface Summary {
  /** The average number of heads in a frame. */
  heads: number
  /** Whole percents of all heads, which always add up to 100. */
  shares: Totals
}

const add = (a: Totals, b: Totals): Totals => ({
  front: a.front + b.front,
  away: a.away + b.away,
  unsure: a.unsure + b.unsure,
})

export const sumOf = (minutes: Minute[]) => minutes.reduce((sum, m) => add(sum, m.sum), NOBODY)

/** Whole percents that add up to 100: the largest leftovers get the missing points. */
export function percents(totals: Totals): Totals {
  const all = headsIn(totals)
  if (all === 0) return NOBODY
  const groups = (['front', 'away', 'unsure'] as const).map((group) => {
    const exact = (totals[group] / all) * 100
    return { group, whole: Math.floor(exact), left: exact - Math.floor(exact) }
  })
  let missing = 100 - groups.reduce((sum, { whole }) => sum + whole, 0)
  for (const item of groups.toSorted((a, b) => b.left - a.left)) {
    if (missing-- > 0) item.whole++
  }
  return Object.fromEntries(groups.map(({ group, whole }) => [group, whole])) as unknown as Totals
}

export function summarise(minutes: Minute[]): Summary {
  const sum = sumOf(minutes)
  const frames = minutes.reduce((count, m) => count + m.frames, 0)
  return { heads: frames === 0 ? 0 : headsIn(sum) / frames, shares: percents(sum) }
}

/** Below this many minutes, one minute says little about a lesson. */
const FEWEST_MINUTES = 5
/** A minute with fewer frames is too short to compare, such as the last one. */
const FEWEST_FRAMES = 5
/** How far the share must fall below the lesson's average, as a part of all heads. */
const SMALLEST_FALL = 0.1
const MOST_SHOWN = 3

export interface MinuteToLookAt {
  minute: number
  /** Whole percents of the heads that faced the front. */
  share: number
  average: number
}

/**
 * Up to three minutes in which the share facing the front was furthest below the average of the
 * whole lesson. Minutes next to each other are one event, so only the lowest of them is given.
 */
export function minutesToLookAt(minutes: Minute[]): MinuteToLookAt[] {
  const usable = minutes.filter((m) => m.frames >= FEWEST_FRAMES && headsIn(m.sum) > 0)
  if (usable.length < FEWEST_MINUTES) return []
  const shareOf = (totals: Totals) => totals.front / headsIn(totals)
  const whole = sumOf(minutes)
  const average = shareOf(whole)

  const lowest = usable
    .map((m) => ({ minute: m.minute, share: shareOf(m.sum), sum: m.sum }))
    .filter(({ share }) => average - share >= SMALLEST_FALL)
    .sort((a, b) => a.share - b.share || a.minute - b.minute)

  const picked: typeof lowest = []
  for (const item of lowest) {
    if (picked.length === MOST_SHOWN) break
    if (picked.every(({ minute }) => Math.abs(minute - item.minute) > 1)) picked.push(item)
  }
  return (
    picked
      .sort((a, b) => a.minute - b.minute)
      // The same rounding as everywhere else in the report.
      .map(({ minute, sum }) => ({
        minute,
        share: percents(sum).front,
        average: percents(whole).front,
      }))
  )
}
