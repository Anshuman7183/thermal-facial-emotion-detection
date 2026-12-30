import { describe, expect, it } from 'vitest'
import type { Minute } from '../engine/minutes'
import { EXAMPLE } from './example'
import { minutesToLookAt, percents, summarise } from './summary'

const minute = (number: number, front: number, away: number, unsure = 0, frames = 30): Minute => ({
  minute: number,
  frames,
  sum: { front: front * frames, away: away * frames, unsure: unsure * frames },
})
/** Ten heads a frame. The numbers say how many of them face the front in each minute. */
const lesson = (...fronts: number[]) => fronts.map((front, i) => minute(i, front, 10 - front))

describe('summarise', () => {
  it('weighs each minute by its frames', () => {
    // 30 frames with 10 heads and 10 frames with 2 heads: 320 heads in 40 frames.
    expect(summarise([minute(0, 5, 5), minute(1, 2, 0, 0, 10)])).toEqual({
      heads: 8,
      shares: { front: 53, away: 47, unsure: 0 },
    })
  })

  it('gives zeros when nobody was found', () => {
    const nobody = { heads: 0, shares: { front: 0, away: 0, unsure: 0 } }
    expect(summarise([])).toEqual(nobody)
    expect(summarise([minute(0, 0, 0)])).toEqual(nobody)
  })

  it('gives percents that always add up to 100', () => {
    expect(percents({ front: 1, away: 1, unsure: 1 })).toEqual({ front: 34, away: 33, unsure: 33 })
    for (let front = 0; front < 30; front++)
      for (let away = 0; away < 30; away++) {
        const { front: a, away: b, unsure: c } = percents({ front, away, unsure: 7 })
        expect(a + b + c).toBe(100)
      }
  })
})

describe('minutes to look at', () => {
  it('finds the minutes furthest below the average, in the order of the lesson', () => {
    // The average is 7 of 10.
    expect(minutesToLookAt(lesson(8, 8, 5, 8, 8, 8, 4, 8, 8, 5))).toEqual([
      { minute: 2, share: 50, average: 70 },
      { minute: 6, share: 40, average: 70 },
      { minute: 9, share: 50, average: 70 },
    ])
  })

  it('gives at most three', () => {
    expect(minutesToLookAt(lesson(9, 1, 9, 2, 9, 3, 9, 4, 9, 9, 9)).map((m) => m.minute)).toEqual([
      1, 3, 5,
    ])
  })

  it('gives only the lowest of minutes that follow each other', () => {
    expect(minutesToLookAt(lesson(9, 9, 4, 3, 4, 9, 9, 9, 9)).map((m) => m.minute)).toEqual([3])
  })

  it('says nothing about fewer than five minutes', () => {
    expect(minutesToLookAt(lesson(9, 9, 1, 9))).toEqual([])
    expect(minutesToLookAt(lesson(9, 9, 1, 9, 9))).toHaveLength(1)
  })

  it('says nothing when the change is small', () => {
    expect(minutesToLookAt(lesson(7, 7, 6, 7, 7, 7))).toEqual([])
    expect(minutesToLookAt(lesson(7, 7, 7, 7, 7, 7))).toEqual([])
  })

  it('leaves out minutes with few frames or nobody in them', () => {
    const minutes = [...lesson(8, 8, 8, 8, 8), minute(5, 0, 10, 0, 4), minute(6, 0, 0)]
    expect(minutesToLookAt(minutes)).toEqual([])
  })

  it('gives the same average as the top of the report', () => {
    // 70.6% facing the front, 22.7% turned away and 6.7% unclear: only two can be rounded up.
    const minutes = Array.from({ length: 60 }, (_, i) =>
      i % 9 === 5 ? minute(i, 300, 400, 50, 1) : minute(i, 560, 140, 50, 1),
    ).map((m) => ({ ...m, frames: 25 }))
    expect(summarise(minutes).shares.front).toBe(70)
    expect(minutesToLookAt(minutes)[0]).toEqual({ minute: 5, share: 40, average: 70 })
  })

  it('has something to show in the example lesson', () => {
    expect(minutesToLookAt(EXAMPLE.minutes).map((m) => m.minute)).toEqual([12, 26, 33])
  })
})
