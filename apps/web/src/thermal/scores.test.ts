/** Every score in the README and on the site must be the one in the results files. */
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import handCheckOriginal from '../../../../training/looking-down/model/test-results.json'
import { percent } from '../components/thermal/Bar'
import handCheck from '../engine/hand-check.json'
import thermal from './results.json'

const readme = readFileSync('../../README.md', 'utf8')
const range = ([low = 0, high = 0]: number[]) => `${(low * 100).toFixed(0)} to ${percent(high)}`
const { main, checks } = thermal
const { looking_down: down, class_view: page, heads, videos } = handCheck

it('the site has the class view results that the training folder wrote', () => {
  expect(handCheck).toEqual(handCheckOriginal)
})

it('the README has the scores of the results files', () => {
  const sentences = [
    `**${percent(main.accuracy)}** (95% range ${range(main.range)}) | ${percent(main.guess)} |`,
    `${percent(down.right)} (${range(down.range)}) | ${percent(down.guess)} | ${String(heads)} heads from ${String(videos)} new classroom videos`,
    `it got ${percent(page.front_counted_as_front)} of the heads that face the front, but only ${percent(page.turned_counted_as_turned)} of the turned ones`,
    `saw only this strip was right for ${percent(checks.strip.accuracy)} of`,
    `the thermal model got ${percent(checks.random.accuracy)}. With people it had never seen, it got ${percent(main.accuracy)}.`,
    `had to find ${percent(down.found_needed)} of the lowered heads. In new classrooms it found ${percent(down.found)},`,
  ]
  for (const sentence of sentences) expect(readme).toContain(sentence)
})

it('the README has no score that this test does not know', () => {
  const known = [
    ...[main.accuracy, ...main.range, main.guess, checks.strip.accuracy, checks.random.accuracy],
    ...[down.right, ...down.range, down.guess, down.found, down.found_needed, 0.95],
    ...[page.front_counted_as_front, page.turned_counted_as_turned],
  ].map(percent)
  expect(readme.match(/\d+%/g)?.filter((score) => !known.includes(score))).toEqual([])
})
