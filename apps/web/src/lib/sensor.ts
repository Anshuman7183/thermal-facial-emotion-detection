/** A pretend camera sensor: it turns the smooth drawn face into real camera pixels. */

import { FACE_WIDTH_METRES } from './distance'
import { greyColour, heat, light, thermalColour } from './face'

export type PictureKind = 'heat' | 'light'

/** The picture shows this much of the scene from top to bottom. */
export const VIEW_HEIGHT_METRES = 0.27

/** The smooth face is worked out once, at this spacing, and then reused for every frame. */
const STEP = 0.0005
const HALF_COLUMNS = 720
const COLUMNS = 2 * HALF_COLUMNS
const ROWS = 600

const savedFaces = new Map<PictureKind, Float32Array>()
const savedColours = new Map<PictureKind, Uint8ClampedArray>()

function smoothFace(kind: PictureKind): Float32Array {
  const saved = savedFaces.get(kind)
  if (saved) return saved
  const shade = kind === 'heat' ? heat : light
  const values = new Float32Array(COLUMNS * ROWS)
  for (let row = 0; row < ROWS; row++) {
    const middle = row * COLUMNS + HALF_COLUMNS
    // Both sides are the same, so work out one and copy it.
    for (let column = 0; column < HALF_COLUMNS; column++) {
      const value = shade((column + 0.5) * STEP, (row + 0.5 - ROWS / 2) * STEP)
      values[middle + column] = value
      values[middle - 1 - column] = value
    }
  }
  savedFaces.set(kind, values)
  return values
}

/** 256 ready-made colours, from the lowest value to the highest. */
function colours(kind: PictureKind): Uint8ClampedArray {
  const saved = savedColours.get(kind)
  if (saved) return saved
  const colour = kind === 'heat' ? thermalColour : greyColour
  const table = new Uint8ClampedArray(256 * 4)
  for (let i = 0; i < 256; i++) table.set([...colour(i / 255), 255], i * 4)
  savedColours.set(kind, table)
  return table
}

/** For each camera pixel along one direction, the points of the smooth face that it covers. */
function pointsCovered(
  pixels: number,
  pixelSize: number,
  perPixel: number,
  move: number,
  limit: number,
): Int32Array {
  const points = new Int32Array(pixels * perPixel)
  for (let i = 0; i < points.length; i++) {
    const metres = ((i + 0.5) / perPixel - pixels / 2) * pixelSize - move
    const point = Math.floor(metres / STEP + limit / 2)
    points[i] = Math.min(limit - 1, Math.max(0, point))
  }
  return points
}

export interface Shot {
  kind: PictureKind
  /** Camera pixels across the face, from facePixels(). */
  facePixels: number
  /** Where the face has moved to, in metres. */
  moveX: number
  moveY: number
}

/** Draw what the camera records, one block for each camera pixel. */
export function drawShot(canvas: HTMLCanvasElement, small: HTMLCanvasElement, shot: Shot): void {
  const screen = canvas.getContext('2d')
  const sensor = small.getContext('2d')
  if (!screen || !sensor || canvas.height === 0) return

  // Camera pixels smaller than a screen pixel can't be shown, so don't work them out.
  const screenPixel = VIEW_HEIGHT_METRES / canvas.height
  const pixelSize = Math.max(FACE_WIDTH_METRES / shot.facePixels, screenPixel)
  const viewWidth = canvas.width * screenPixel
  // Always an odd number, so one pixel sits exactly in the middle and the edges are covered.
  const columns = 2 * Math.ceil(viewWidth / pixelSize / 2) + 1
  const rows = 2 * Math.ceil(VIEW_HEIGHT_METRES / pixelSize / 2) + 1

  // Each camera pixel records the average of everything it covers.
  const perPixel = Math.min(8, Math.max(1, Math.round(pixelSize / STEP)))
  const across = pointsCovered(columns, pixelSize, perPixel, shot.moveX, COLUMNS)
  const down = pointsCovered(rows, pixelSize, perPixel, shot.moveY, ROWS)
  const face = smoothFace(shot.kind)
  const table = colours(shot.kind)

  small.width = columns
  small.height = rows
  const image = sensor.createImageData(columns, rows)
  const totals = new Float32Array(columns)
  for (let row = 0; row < rows; row++) {
    totals.fill(0)
    for (let i = 0; i < perPixel; i++) {
      const start = (down[row * perPixel + i] ?? 0) * COLUMNS
      for (let j = 0; j < across.length; j++) {
        const column = perPixel === 1 ? j : Math.floor(j / perPixel)
        totals[column] = (totals[column] ?? 0) + (face[start + (across[j] ?? 0)] ?? 0)
      }
    }
    for (let column = 0; column < columns; column++) {
      const value = (totals[column] ?? 0) / (perPixel * perPixel)
      const from = Math.round(255 * Math.min(1, Math.max(0, value))) * 4
      const to = (row * columns + column) * 4
      image.data[to] = table[from] ?? 0
      image.data[to + 1] = table[from + 1] ?? 0
      image.data[to + 2] = table[from + 2] ?? 0
      image.data[to + 3] = 255
    }
  }
  sensor.putImageData(image, 0, 0)

  const width = (columns * pixelSize) / screenPixel
  const height = (rows * pixelSize) / screenPixel
  screen.imageSmoothingEnabled = false
  screen.drawImage(small, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height)
}
