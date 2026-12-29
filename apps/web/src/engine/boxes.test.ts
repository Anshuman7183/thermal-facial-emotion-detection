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
  it('is one pass for a small class, and three for a large class', () => {
    expect(PARTS.small).toEqual([{ left: 0, width: 1 }])
    expect(PARTS.large).toHaveLength(3)
    expect(whole).toEqual({ left: 0, width: 1 })
  })

  it('covers the whole width, with the two sides sharing the middle', () => {
    expect(leftPart.left).toBe(0)
    expect(rightPart.left + rightPart.width).toBeCloseTo(1, 10)
    expect(leftPart.width).toBe(0.54)
    expect(rightPart.width).toBe(0.54)
  })

  it('puts a box from one part in the right place on the picture', () => {
    const [box] = toBoxes([row(HEAD, 0.9, 320, 64, 640, 128)], rightPart)
    expect(box?.left).toBeCloseTo(0.46 + 0.27, 10)
    expect(box?.right).toBeCloseTo(1, 10)
    expect(box?.top).toBeCloseTo(0.1, 10)
    expect(box?.bottom).toBeCloseTo(0.2, 10)
  })

  it('drops a box that touches the inner cut edge, and only that edge', () => {
    const atLeftEdge = row(HEAD, 0.9, 0, 100, 60, 200)
    const atRightEdge = row(HEAD, 0.9, 580, 100, 640, 200)
    const both = [atLeftEdge, atRightEdge]
    expect(toBoxes(both, whole)).toHaveLength(2)
    expect(toBoxes(both, leftPart).map((b) => b.left)).toEqual([0])
    expect(toBoxes(both, rightPart).map((b) => b.right)).toEqual([1])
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
