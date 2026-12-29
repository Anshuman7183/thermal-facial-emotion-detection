/** Turns the boxes of one frame into class totals. */
import {
  FACE,
  FIRST_DIRECTION,
  HEAD,
  holdsMiddle,
  LAST_DIRECTION,
  overlap,
  type Area,
  type Box,
} from './boxes'
import { stepsApart } from './room'
import {
  DIRECTION_OVERLAP,
  DIRECTION_SCORE,
  FACE_SCORE,
  FRONT_STEPS,
  HEAD_SCORE,
} from './settings'

export interface Totals {
  front: number
  away: number
  unsure: number
}

export type Group = keyof Totals

export const NOBODY: Totals = { front: 0, away: 0, unsure: 0 }

export const headsIn = ({ front, away, unsure }: Totals) => front + away + unsure

/** What one frame gives the page: class totals, and where to draw. Never a direction for a head. */
export interface Reading {
  totals: Totals
  /** Counted heads, which get an outline. */
  counted: Area[]
  /** Everything that might be a head, which gets blurred. */
  maybeHeads: Area[]
}

/** The direction of a head as a step on the ring, or null when the model isn't sure. */
export function headDirection(head: Area, boxes: Box[]): number | null {
  let best: Box | null = null
  for (const box of boxes) {
    if (box.kind < FIRST_DIRECTION || box.kind > LAST_DIRECTION) continue
    if (box.score <= (best?.score ?? 0) || overlap(box, head) <= DIRECTION_OVERLAP) continue
    best = box
  }
  if (!best || best.score < DIRECTION_SCORE) return null
  return best.kind - FIRST_DIRECTION
}

export function groupOf(head: Area, boxes: Box[], board: number): Group {
  const direction = headDirection(head, boxes)
  if (direction === null) return 'unsure'

  // Someone who faces the camera must show a face. If there is none, the model contradicts itself.
  const facesCamera = stepsApart(direction, 0) <= 1
  const hasFace = boxes.some(
    (box) => box.kind === FACE && box.score > FACE_SCORE && holdsMiddle(head, box),
  )
  if (facesCamera && !hasFace) return 'unsure'

  return stepsApart(direction, board) <= FRONT_STEPS ? 'front' : 'away'
}

/** Adds up one frame. The group of each head goes straight into the totals and nowhere else. */
export function countFrame(boxes: Box[], board: number, area: Area | null): Reading {
  const totals = { ...NOBODY }
  const maybeHeads = boxes.filter((box) => box.kind === HEAD)
  const counted = maybeHeads.filter(
    (head) => head.score > HEAD_SCORE && (!area || holdsMiddle(area, head)),
  )
  for (const head of counted) totals[groupOf(head, boxes, board)]++
  return { totals, counted: counted.map(place), maybeHeads: maybeHeads.map(place) }
}

/** Only the position. The score stays behind. */
const place = ({ left, top, right, bottom }: Area): Area => ({ left, top, right, bottom })
