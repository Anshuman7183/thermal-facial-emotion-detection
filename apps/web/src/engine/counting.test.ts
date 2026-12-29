import { describe, expect, it } from 'vitest'
import { FACE, FIRST_DIRECTION, HEAD, type Area, type Box } from './boxes'
import { countFrame, groupOf, headDirection, headsIn } from './counting'
import { boardStep, PLACES } from './room'

const HERE: Area = { left: 0.4, top: 0.4, right: 0.5, bottom: 0.5 }
const FAR: Area = { left: 0.8, top: 0.8, right: 0.9, bottom: 0.9 }
const AT_BOARD = 0

const box = (kind: number, score = 0.9, at = HERE): Box => ({ ...at, kind, score })
const head = (score = 0.9, at = HERE) => box(HEAD, score, at)
const face = (score = 0.9, at = HERE) => box(FACE, score, at)
/** Step 0 is front, 2 is the person's right side, 4 is the back of the head. */
const facing = (step: number, score = 0.9, at = HERE) => box(FIRST_DIRECTION + step, score, at)
const [FRONT, RIGHT_FRONT, RIGHT, , BACK, , LEFT, LEFT_FRONT] = [0, 1, 2, 3, 4, 5, 6, 7] as const

describe('headDirection', () => {
  it('takes the best scoring direction that lies over the head', () => {
    expect(headDirection(HERE, [facing(BACK, 0.4), facing(RIGHT, 0.8)])).toBe(RIGHT)
  })

  it('ignores a better direction that belongs to someone else', () => {
    expect(headDirection(HERE, [facing(BACK, 0.99, FAR), facing(RIGHT, 0.5)])).toBe(RIGHT)
  })

  it('needs an overlap of more than 0.6', () => {
    const shifted = (by: number) => ({ ...HERE, left: HERE.left + by, right: HERE.right + by })
    // Moving a 0.1 wide box by 0.02 leaves an overlap of 0.67. Moving it by 0.03 leaves 0.54.
    expect(headDirection(HERE, [facing(BACK, 0.9, shifted(0.02))])).toBe(BACK)
    expect(headDirection(HERE, [facing(BACK, 0.9, shifted(0.03))])).toBeNull()
  })

  it('is unknown below a score of 0.3, and known from 0.3', () => {
    expect(headDirection(HERE, [facing(BACK, 0.29)])).toBeNull()
    expect(headDirection(HERE, [facing(BACK, 0.3)])).toBe(BACK)
  })
})

describe('groupOf, with the camera at the board', () => {
  it.each([
    [FRONT, 'front'],
    [RIGHT_FRONT, 'front'],
    [LEFT_FRONT, 'front'],
    [RIGHT, 'away'],
    [3, 'away'],
    [BACK, 'away'],
    [5, 'away'],
    [LEFT, 'away'],
  ])('direction %d is %s', (step, group) => {
    expect(groupOf(HERE, [facing(step), face()], AT_BOARD)).toBe(group)
  })

  it('can’t tell without a direction', () => {
    expect(groupOf(HERE, [face()], AT_BOARD)).toBe('unsure')
  })

  it.each([FRONT, RIGHT_FRONT, LEFT_FRONT])(
    'can’t tell when direction %d has no face to go with it',
    (step) => {
      expect(groupOf(HERE, [facing(step)], AT_BOARD)).toBe('unsure')
      expect(groupOf(HERE, [facing(step), face(0.35)], AT_BOARD)).toBe('unsure')
      expect(groupOf(HERE, [facing(step), face(0.9, FAR)], AT_BOARD)).toBe('unsure')
      expect(groupOf(HERE, [facing(step), face(0.36)], AT_BOARD)).toBe('front')
    },
  )

  it('needs no face for someone who looks sideways or away', () => {
    expect(groupOf(HERE, [facing(RIGHT)], AT_BOARD)).toBe('away')
    expect(groupOf(HERE, [facing(BACK)], AT_BOARD)).toBe('away')
  })
})

describe('groupOf, for all eight places of the camera', () => {
  it.each(PLACES.map((name, place) => [name, place] as const))(
    '%s: facing the front is the board and one step to each side',
    (_, place) => {
      const board = boardStep(place)
      const groups = Array.from({ length: 8 }, (_, turn) =>
        groupOf(HERE, [facing((board + turn) % 8), face()], board),
      )
      expect(groups).toEqual(['front', 'front', 'away', 'away', 'away', 'away', 'away', 'front'])
    },
  )

  it('sees the back of the head as facing the front, from the back wall', () => {
    const board = boardStep(PLACES.indexOf('Back wall'))
    expect(groupOf(HERE, [facing(BACK)], board)).toBe('front')
    expect(groupOf(HERE, [facing(FRONT), face()], board)).toBe('away')
    expect(groupOf(HERE, [facing(FRONT)], board)).toBe('unsure')
  })
})

describe('countFrame', () => {
  it('counts a head above 0.35, and not at 0.35', () => {
    expect(headsIn(countFrame([head(0.35)], AT_BOARD, null).totals)).toBe(0)
    expect(headsIn(countFrame([head(0.36)], AT_BOARD, null).totals)).toBe(1)
  })

  it('adds up a small class', () => {
    const at = (left: number): Area => ({ left, top: 0.1, right: left + 0.1, bottom: 0.2 })
    const [a, b, c] = [at(0.1), at(0.4), at(0.7)]
    const boxes = [
      ...[head(0.9, a), facing(FRONT, 0.8, a), face(0.8, a)],
      ...[head(0.9, b), facing(BACK, 0.8, b)],
      head(0.9, c),
    ]
    expect(countFrame(boxes, AT_BOARD, null).totals).toEqual({ front: 1, away: 1, unsure: 1 })
  })

  it('leaves out heads whose middle is outside the counting area, but still blurs them', () => {
    const rightHalf: Area = { left: 0.5, top: 0, right: 1, bottom: 1 }
    const reading = countFrame([head(0.9, HERE), head(0.9, FAR)], AT_BOARD, rightHalf)
    expect(reading.totals).toEqual({ front: 0, away: 0, unsure: 1 })
    expect(reading.counted).toEqual([FAR])
    expect(reading.maybeHeads).toEqual([HERE, FAR])
  })

  it('blurs a head that it is too unsure to count', () => {
    const reading = countFrame([head(0.2)], AT_BOARD, null)
    expect(reading.counted).toEqual([])
    expect(reading.maybeHeads).toEqual([HERE])
  })

  it('never says which way one head is turned', () => {
    const reading = countFrame([head(), facing(FRONT), face()], AT_BOARD, null)
    expect(Object.keys(reading).sort()).toEqual(['counted', 'maybeHeads', 'totals'])
    for (const place of [...reading.counted, ...reading.maybeHeads]) {
      expect(Object.keys(place).sort()).toEqual(['bottom', 'left', 'right', 'top'])
    }
  })
})
