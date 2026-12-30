/**
 * Turns a thermal picture into the grey square that the model sees.
 * The same steps as training/thermal-emotion/lib/prepare.py. prepare.test.ts compares the two.
 */
import savedTables from './colour-tables.json'

export type Style = keyof typeof savedTables
export const STYLES = Object.keys(savedTables) as Style[]
/** 256 colours for each style, from the coldest to the warmest. */
export const TABLES: Record<Style, number[][]> = savedTables

export const SIZE = 160

/** Whole pixels. The right and bottom edges are not part of the box. */
export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

export interface Grey {
  width: number
  height: number
  values: Uint8Array
}

/** Each pixel gets the place of the nearest colour in the table: 0 is cold, 255 is warm. */
export function toGrey(rgba: Uint8ClampedArray, width: number, height: number, style: Style): Grey {
  const table = TABLES[style]
  const known = new Map<number, number>()
  const values = new Uint8Array(width * height)
  for (let i = 0; i < values.length; i++) {
    const [r, g, b] = [rgba[i * 4] ?? 0, rgba[i * 4 + 1] ?? 0, rgba[i * 4 + 2] ?? 0]
    const colour = (r << 16) | (g << 8) | b
    let place = known.get(colour)
    if (place === undefined) {
      place = 0
      let nearest = Infinity
      for (let at = 0; at < table.length; at++) {
        const [x = 0, y = 0, z = 0] = table[at] ?? []
        const far = (r - x) ** 2 + (g - y) ** 2 + (b - z) ** 2
        if (far < nearest) [nearest, place] = [far, at]
      }
      known.set(colour, place)
    }
    values[i] = place
  }
  return { width, height, values }
}

/** The camera that made the training pictures. It prints a cross and numbers on each one. */
export const TRAINING_CAMERA = {
  width: 240,
  height: 320,
  clear: { left: 0, top: 46, right: 190, bottom: 320 },
}

const isCross = (x: number, y: number) =>
  (y >= 158 && y < 162 && x >= 105 && x < 135) ||
  (y >= 145 && y < 175 && x >= 118 && x < 122) ||
  (y >= 152 && y < 168 && x >= 112 && x < 128)

/** Fills the aiming cross from the outside in, each pixel with the average of its neighbours. */
export function fillCross({ width, height, values }: Grey): Grey {
  const filled = Uint8Array.from(values)
  let empty = new Set<number>()
  for (let i = 0; i < filled.length; i++)
    if (isCross(i % width, Math.floor(i / width))) empty.add(i)
  while (empty.size > 0) {
    const now = new Map<number, number>()
    for (const i of empty) {
      let [total, count] = [0, 0]
      for (const down of [-width, 0, width])
        for (const across of [-1, 0, 1]) {
          const at = i + down + across
          if (empty.has(at)) continue
          total += filled[at] ?? 0
          count++
        }
      if (count > 0) now.set(i, Math.floor((2 * total + count) / (2 * count)))
    }
    for (const [i, value] of now) filled[i] = value
    empty = new Set([...empty].filter((i) => !now.has(i)))
  }
  return { width, height, values: filled }
}

/** How much of each old pixel is in new pixel `at`: the first old pixel, and the shares. */
function shares(at: number, length: number, size: number) {
  const [from, to] = [(at * length) / size, ((at + 1) * length) / size]
  const first = Math.floor(from)
  const parts: number[] = []
  for (let i = first; i < Math.min(length, Math.ceil(to)); i++)
    parts.push((Math.max(0, Math.min(to, i + 1) - Math.max(from, i)) * size) / length)
  return { first, parts }
}

/** Cuts out the box, fills it to a square with its own average, and changes the size. */
export function toSquare({ width, values }: Grey, box: Box, size = SIZE): Uint8Array {
  const [wide, high] = [box.right - box.left, box.bottom - box.top]
  const side = Math.max(wide, high)
  let sum = 0
  for (let y = box.top; y < box.bottom; y++)
    for (let x = box.left; x < box.right; x++) sum += values[y * width + x] ?? 0
  const fill = Math.floor((sum * 2 + wide * high) / (2 * wide * high))
  const square = new Float64Array(side * side).fill(fill)
  const [down, across] = [Math.floor((side - high) / 2), Math.floor((side - wide) / 2)]
  for (let y = 0; y < high; y++)
    for (let x = 0; x < wide; x++)
      square[(y + down) * side + x + across] = values[(box.top + y) * width + box.left + x] ?? 0

  const all = Array.from({ length: size }, (_, at) => shares(at, side, size))
  // First the rows, then the columns.
  const rows = new Float64Array(size * side)
  all.forEach(({ first, parts }, y) => {
    parts.forEach((part, i) => {
      for (let x = 0; x < side; x++)
        rows[y * side + x] =
          (rows[y * side + x] ?? 0) + part * (square[(first + i) * side + x] ?? 0)
    })
  })
  const result = new Uint8Array(size * size)
  for (let y = 0; y < size; y++)
    all.forEach(({ first, parts }, x) => {
      let value = 0
      parts.forEach((part, i) => (value += part * (rows[y * side + first + i] ?? 0)))
      result[y * size + x] = Math.floor(value + 0.5)
    })
  return result
}

const isTrainingCamera = ({ width, height }: { width: number; height: number }) =>
  width === TRAINING_CAMERA.width && height === TRAINING_CAMERA.height

/** Where a head may be: not on the printed parts, when we know where they are. */
export const clearPart = (picture: { width: number; height: number }): Box =>
  isTrainingCamera(picture)
    ? TRAINING_CAMERA.clear
    : { left: 0, top: 0, right: picture.width, bottom: picture.height }

/** Everything together: from the colours of a picture to what the model sees. */
export function prepare(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  style: Style,
  box: Box,
): Uint8Array {
  const grey = toGrey(rgba, width, height, style)
  return toSquare(isTrainingCamera(grey) ? fillCross(grey) : grey, box)
}
