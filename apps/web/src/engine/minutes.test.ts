import { describe, expect, it } from 'vitest'
import { addFrame, average, type Minute } from './minutes'

describe('minute by minute', () => {
  const totals = (front: number, away: number, unsure: number) => ({ front, away, unsure })

  it('averages the frames of each minute', () => {
    let minutes: Minute[] = []
    minutes = addFrame(minutes, 0, totals(10, 4, 0))
    minutes = addFrame(minutes, 59.9, totals(12, 2, 1))
    minutes = addFrame(minutes, 60, totals(5, 5, 5))
    expect(minutes.map((m) => m.minute)).toEqual([0, 1])
    expect(minutes.map((m) => m.frames)).toEqual([2, 1])
    expect(minutes.map(average)).toEqual([totals(11, 3, 0.5), totals(5, 5, 5)])
  })

  it('counts a frame with nobody in it', () => {
    const minutes = addFrame(addFrame([], 1, totals(4, 0, 0)), 3, totals(0, 0, 0))
    expect(minutes.map(average)).toEqual([totals(2, 0, 0)])
  })
})
