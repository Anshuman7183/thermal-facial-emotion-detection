import { describe, expect, it } from 'vitest'
import type { Minute } from '../engine/minutes'
import { csvOf } from './csv'
import { EXAMPLE } from './example'
import { lengthInWords, lessonOf, type Lesson } from './lesson'
import { fromApi, toApi } from './saved'

const minutes: Minute[] = [
  { minute: 0, frames: 30, sum: { front: 400, away: 150, unsure: 50 } },
  { minute: 1, frames: 7, sum: { front: 70, away: 0, unsure: 1 } },
]
const run = {
  id: 'abc',
  source: 'file',
  startedAt: '2026-12-30T09:00:00.000Z',
  seconds: 74.9,
} as const
const lesson: Lesson = {
  id: 'abc',
  title: 'Fractions',
  note: '',
  source: 'video',
  startedAt: run.startedAt,
  seconds: 74,
  minutes,
}

describe('a run becomes a lesson', () => {
  it('keeps the totals and names the lesson after its start', () => {
    const made = lessonOf({ run, minutes })
    expect(made).toEqual({ ...lesson, title: made?.title })
    expect(made?.title).toMatch(/^Lesson, 30 December 2026/)
    expect(lessonOf({ run: { ...run, source: 'sample' }, minutes })?.title).toMatch(/^Sample clip,/)
  })

  it('gives nothing when nothing was counted', () => {
    expect(lessonOf({ run: null, minutes })).toBeNull()
    expect(lessonOf({ run, minutes: [] })).toBeNull()
  })
})

describe('what is sent to the API', () => {
  it('is these fields and nothing else', () => {
    expect(toApi(lesson)).toEqual({
      title: 'Fractions',
      note: '',
      source: 'video',
      started_at: '2026-12-30T09:00:00.000Z',
      duration_seconds: 74,
      minutes: [
        {
          minute: 0,
          frames: 30,
          heads_found: 600,
          facing_front: 400,
          turned_away: 150,
          unclear: 50,
        },
        { minute: 1, frames: 7, heads_found: 71, facing_front: 70, turned_away: 0, unclear: 1 },
      ],
    })
  })

  it('comes back as the same lesson', () => {
    expect(fromApi({ id: 'abc', ...toApi(lesson) })).toEqual(lesson)
  })
})

describe('length in words', () => {
  it.each([
    [0, '0 seconds'],
    [1, '1 second'],
    [59, '59 seconds'],
    [60, '1 minute'],
    [2_400, '40 minutes'],
    [3_600, '1 hour'],
    [3_599, '1 hour'],
    [7_260, '2 hours 1 minute'],
  ])('%i seconds is %s', (seconds, words) => {
    expect(lengthInWords(seconds)).toBe(words)
  })
})

describe('the CSV file', () => {
  it('has the averages of each minute', () => {
    const rows = csvOf(lesson, false).split('\r\n')
    expect(rows).toContain('1,30,20,13.33,5,1.67,67,"Counted"')
    expect(rows).toContain('2,7,10.14,10,0,0.14,99,"Counted"')
    expect(rows.join()).not.toContain('Sample data')
  })

  it('says "Sample data" at the top and in every row of the example', () => {
    const rows = csvOf(EXAMPLE, true).trimEnd().split('\r\n')
    expect(rows[0]).toContain('"Sample data"')
    expect(rows.filter((row) => /^\d/.test(row))).toHaveLength(40)
    expect(
      rows.filter((row) => /^\d/.test(row)).every((row) => row.endsWith('"Sample data"')),
    ).toBe(true)
  })

  it('turns text that looks like a formula into plain text', () => {
    const csv = csvOf({ ...lesson, title: '=1+1', note: '@SUM(A1) said "hello"\nto us' }, false)
    expect(csv).toContain('"\'=1+1"')
    expect(csv).toContain('"\'@SUM(A1) said ""hello""\nto us"')
  })
})

describe('the example lesson', () => {
  it('has 40 minutes with whole numbers that are not negative', () => {
    expect(EXAMPLE.minutes).toHaveLength(40)
    for (const { sum } of EXAMPLE.minutes)
      for (const value of Object.values(sum) as number[]) {
        expect(Number.isInteger(value)).toBe(true)
        expect(value).toBeGreaterThan(0)
      }
  })
})
