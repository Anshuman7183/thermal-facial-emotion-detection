import { describe, expect, it } from 'vitest'
import {
  FACE,
  HEAD,
  holdsMiddle,
  keepHeadsAndFaces,
  mergeDoubles,
  overlap,
  PARTS,
  toBoxes,
  type Area,
  type Box,
  type Part,
} from './boxes'

/** One row of model output: a box in 640-pixel units. */
const row = (kind: number, score = 0.9, x1 = 100, y1 = 100, x2 = 200, y2 = 200) =>
  Float32Array.of(x1, y1, x2, y2, score, kind)
const output = (...rows: Float32Array[]) => Float32Array.from(rows.flatMap((r) => [...r]))

const area = (left: number, top: number, right: number, bottom: number): Area => ({
  left,
  top,
  right,
  bottom,
})
const head = (at: Area, score: number, kind = HEAD): Box => ({ ...at, score, kind })

const [whole, leftPart, rightPart] = PARTS.large as [Part, Part, Part]

function expectArea(found: Area | undefined, expected: Area) {
  for (const edge of ['left', 'top', 'right', 'bottom'] as const) {
    expect(found?.[edge]).toBeCloseTo(expected[edge], 10)
  }
}

describe('keepHeadsAndFaces', () => {
  it('throws away adult, child, male, female and every other class we do not use', () => {
    const everything = output(...Array.from({ length: 34 }, (_, kind) => row(kind)))
    const kinds = keepHeadsAndFaces(everything).map((r) => r[5])
    expect(kinds).toEqual([7, 8, 9, 10, 11, 12, 13, 14, 15, 16])
    for (const never of [1, 2, 3, 4]) expect(kinds).not.toContain(never)
  })

  it('gives nothing for an empty picture', () => {
    expect(keepHeadsAndFaces(new Float32Array())).toEqual([])
  })
})

describe('the parts of a picture', () => {
  it('is one look for a small class, three for a large class and seven for a large room', () => {
    expect(PARTS.small).toEqual([area(0, 0, 1, 1)])
    expect(PARTS.large).toHaveLength(3)
    expect(PARTS.room).toHaveLength(7)
    // Every size starts with the whole picture, for heads that are close to the camera.
    expect(whole).toEqual(area(0, 0, 1, 1))
    expect(PARTS.room[0]).toEqual(area(0, 0, 1, 1))
  })

  it('has two parts side by side for a large class', () => {
    expectArea(leftPart, area(0, 0, 0.54, 1))
    expectArea(rightPart, area(0.46, 0, 1, 1))
  })

  it.each([
    ['top left', 1, area(0, 0, 0.37, 0.54)],
    ['top middle', 2, area(0.315, 0, 0.685, 0.54)],
    ['top right', 3, area(0.63, 0, 1, 0.54)],
    ['bottom left', 4, area(0, 0.46, 0.37, 1)],
    ['bottom middle', 5, area(0.315, 0.46, 0.685, 1)],
    ['bottom right', 6, area(0.63, 0.46, 1, 1)],
  ])('has a %s part for a large room', (_, i, expected) => {
    expectArea(PARTS.room[i], expected)
  })

  it('puts a box from one part in the right place on the picture', () => {
    const middle = row(HEAD, 0.9, 160, 320, 320, 640 - 64)
    const [onRight] = toBoxes([middle], rightPart)
    expectArea(onRight, area(0.46 + 0.135, 0.5, 0.46 + 0.27, 0.9))
    const [inCorner] = toBoxes([middle], PARTS.room[6] as Part)
    expectArea(inCorner, area(0.63 + 0.0925, 0.46 + 0.27, 0.63 + 0.185, 0.46 + 0.486))
  })

  it.each([
    ['the whole picture', PARTS.small[0], ['left', 'top', 'right', 'bottom']],
    ['the left part of a large class', PARTS.large[1], ['left', 'top', 'bottom']],
    ['the right part of a large class', PARTS.large[2], ['top', 'right', 'bottom']],
    ['the top left part of a large room', PARTS.room[1], ['left', 'top']],
    ['the top middle part', PARTS.room[2], ['top']],
    ['the top right part', PARTS.room[3], ['top', 'right']],
    ['the bottom left part', PARTS.room[4], ['left', 'bottom']],
    ['the bottom middle part', PARTS.room[5], ['bottom']],
    ['the bottom right part', PARTS.room[6], ['right', 'bottom']],
  ])('in %s, keeps a box at a real edge and drops one at an inner edge', (_, part, real) => {
    const touching = {
      left: row(HEAD, 0.9, 1, 300, 60, 360),
      top: row(HEAD, 0.9, 300, 1, 360, 60),
      right: row(HEAD, 0.9, 580, 300, 639, 360),
      bottom: row(HEAD, 0.9, 300, 580, 360, 639),
    }
    const kept = Object.entries(touching).filter(
      ([, box]) => toBoxes([box], part as Part).length === 1,
    )
    expect(kept.map(([edge]) => edge)).toEqual(real)
  })

  it('drops boxes that are too unsure even to blur', () => {
    expect(toBoxes([row(HEAD, 0.1), row(HEAD, 0.2)], whole)).toHaveLength(1)
  })
})

describe('overlap', () => {
  it('is 1 for the same box, 0 for boxes apart, and a third for boxes half on each other', () => {
    expect(overlap(area(0, 0, 0.2, 0.2), area(0, 0, 0.2, 0.2))).toBeCloseTo(1, 10)
    expect(overlap(area(0, 0, 0.2, 0.2), area(0.5, 0.5, 0.7, 0.7))).toBe(0)
    expect(overlap(area(0, 0, 0.2, 0.2), area(0.1, 0, 0.3, 0.2))).toBeCloseTo(1 / 3, 10)
  })
})

describe('holdsMiddle', () => {
  it('looks at the middle, not at the edges', () => {
    const outer = area(0.2, 0.2, 0.6, 0.6)
    expect(holdsMiddle(outer, area(0.1, 0.1, 0.4, 0.4))).toBe(true)
    expect(holdsMiddle(outer, area(0, 0, 0.3, 0.3))).toBe(false)
  })
})

describe('mergeDoubles', () => {
  const place = area(0.1, 0.1, 0.2, 0.2)
  const almost = area(0.105, 0.1, 0.205, 0.2)

  it('keeps the better of two boxes on the same head', () => {
    expect(mergeDoubles([head(almost, 0.5), head(place, 0.8)])).toEqual([head(place, 0.8)])
  })

  it('keeps two heads that are close together', () => {
    const neighbour = area(0.15, 0.1, 0.25, 0.2)
    expect(mergeDoubles([head(place, 0.8), head(neighbour, 0.7)])).toHaveLength(2)
  })

  it('keeps a head and a face in the same place, because they are different things', () => {
    expect(mergeDoubles([head(place, 0.8), head(place, 0.7, FACE)])).toHaveLength(2)
  })
})
