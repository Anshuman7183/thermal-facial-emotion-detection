import { headsIn } from '../engine/counting'
import { average } from '../engine/minutes'
import { dateAndTime, lengthInWords, type Lesson } from './lesson'
import { percents } from './summary'

/** A spreadsheet runs text that starts with one of these as a formula. */
const FORMULA = /^[=+\-@\t\r]/

function cell(value: string | number): string {
  if (typeof value === 'number') return String(value)
  const safe = FORMULA.test(value) ? `'${value}` : value
  return `"${safe.replaceAll('"', '""')}"`
}

/** The lesson as a table for a spreadsheet: averages for each minute. */
export function csvOf(lesson: Lesson, isSample: boolean): string {
  const data = isSample ? 'Sample data' : 'Counted'
  const rows: (string | number)[][] = [
    ...(isSample ? [['Sample data', 'These numbers are made up']] : []),
    ['Lesson', lesson.title],
    ...(isSample ? [] : [['Date', dateAndTime(lesson.startedAt)]]),
    ['Length', lengthInWords(lesson.seconds)],
    ['Note', lesson.note],
    ['Good to know', 'Turned heads are often counted as facing the front'],
    [],
    [
      'Minute',
      'Frames read',
      'Heads, average',
      'Facing the front, average',
      'Turned away, average',
      'Can’t tell, average',
      'Facing the front, %',
      'Data',
    ],
    ...lesson.minutes.map((m) => {
      const each = average(m)
      const round = (value: number) => Number(value.toFixed(2))
      return [
        m.minute + 1,
        m.frames,
        round(headsIn(each)),
        round(each.front),
        round(each.away),
        round(each.unsure),
        percents(m.sum).front,
        data,
      ]
    }),
  ]
  // The first character tells Excel that this is UTF-8.
  return `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`
}

export function downloadCsv(lesson: Lesson, isSample: boolean) {
  const address = URL.createObjectURL(
    new Blob([csvOf(lesson, isSample)], { type: 'text/csv;charset=utf-8' }),
  )
  const link = document.createElement('a')
  link.href = address
  link.download = isSample
    ? 'sample-data-lesson.csv'
    : `lesson-${lesson.startedAt.slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(address)
}
