/** Turns the raw numbers from the model into boxes on the picture. */
import { BLUR_SCORE, CUT_MARGIN, PART_WIDTH, SAME_BOX_OVERLAP } from './settings'

/** The model sees a square picture of this many pixels. */
export const MODEL_SIZE = 640
/** x1, y1, x2, y2, score, class. */
const ROW = 6

/** The class numbers we use. 8 to 15 are a ring of eight head directions, 45 degrees apart. */
export const HEAD = 7
export const FIRST_DIRECTION = 8
export const LAST_DIRECTION = 15
export const FACE = 16

/** A box on the picture. Positions go from 0 (left, top) to 1 (right, bottom). */
export interface Area {
  left: number
  top: number
  right: number
  bottom: number
}

export interface Box extends Area {
  kind: number
  score: number
}

/** A part of the picture that the model looks at in one pass. */
export interface Part {
  left: number
  width: number
  /** The inner edge, where a head may be cut in half. */
  cut?: 'left' | 'right'
}

export type ClassSize = 'small' | 'large'

const WHOLE: Part = { left: 0, width: 1 }

/** Small class: one pass. Large class: the whole picture, then a closer look at each side. */
export const PARTS: Record<ClassSize, Part[]> = {
  small: [WHOLE],
  large: [
    WHOLE,
    { left: 0, width: PART_WIDTH, cut: 'right' },
    { left: 1 - PART_WIDTH, width: PART_WIDTH, cut: 'left' },
  ],
}

/**
 * Keeps heads, head directions and faces, and throws everything else away.
 * The model also guesses adult, child, male and female. We never use those, so this must be the
 * first thing that happens to its output.
 */
export function keepHeadsAndFaces(output: Float32Array): Float32Array[] {
  const rows: Float32Array[] = []
  for (let i = 0; i + ROW <= output.length; i += ROW) {
    const kind = output[i + 5] ?? 0
    if (kind >= HEAD && kind <= FACE) rows.push(output.slice(i, i + ROW))
  }
  return rows
}

/** Moves the rows of one pass onto the whole picture. Heads cut in half at the inner edge go. */
export function toBoxes(rows: Float32Array[], part: Part): Box[] {
  const boxes: Box[] = []
  for (const [x1 = 0, y1 = 0, x2 = 0, y2 = 0, score = 0, kind = 0] of rows) {
    if (score < BLUR_SCORE) continue
    if (part.cut === 'right' && x2 >= MODEL_SIZE - CUT_MARGIN) continue
    if (part.cut === 'left' && x1 <= CUT_MARGIN) continue
    boxes.push({
      left: part.left + (x1 / MODEL_SIZE) * part.width,
      right: part.left + (x2 / MODEL_SIZE) * part.width,
      top: y1 / MODEL_SIZE,
      bottom: y2 / MODEL_SIZE,
      score,
      kind,
    })
  }
  return boxes
}

const size = (a: Area) => Math.max(0, a.right - a.left) * Math.max(0, a.bottom - a.top)

/** Shared area divided by total area: 0 is apart, 1 is the same box. */
export function overlap(a: Area, b: Area): number {
  const shared = size({
    left: Math.max(a.left, b.left),
    top: Math.max(a.top, b.top),
    right: Math.min(a.right, b.right),
    bottom: Math.min(a.bottom, b.bottom),
  })
  return shared === 0 ? 0 : shared / (size(a) + size(b) - shared)
}

/** Is the middle of `inner` inside `outer`? */
export function holdsMiddle(outer: Area, inner: Area): boolean {
  const x = (inner.left + inner.right) / 2
  const y = (inner.top + inner.bottom) / 2
  return x >= outer.left && x <= outer.right && y >= outer.top && y <= outer.bottom
}

/** Several passes can find the same head. Keeps the box with the higher score. */
export function mergeDoubles(boxes: Box[]): Box[] {
  const kept: Box[] = []
  for (const box of boxes.toSorted((a, b) => b.score - a.score)) {
    const seen = kept.some((k) => k.kind === box.kind && overlap(k, box) > SAME_BOX_OVERLAP)
    if (!seen) kept.push(box)
  }
  return kept
}
