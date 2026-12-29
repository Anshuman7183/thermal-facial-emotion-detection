/** Draws a frame on the screen: heads blurred, and the same plain outline on every counted head. */
import type { Area } from './boxes'
import type { Reading } from './counting'

/** A blurred head is made of this many blocks across. Too few to know a face by. */
const HEAD_BLOCKS = 5
/** Before the heads are known, the whole picture is blurred to this many blocks across. */
const PICTURE_BLOCKS = 48
/** Blur a little more than the head box. */
const EXTRA = 0.15

const small = document.createElement('canvas')

export function drawPicture(
  screen: HTMLCanvasElement,
  frame: HTMLCanvasElement,
  reading: Reading | null,
  blur: boolean,
) {
  screen.width = frame.width
  screen.height = frame.height
  const pen = screen.getContext('2d')
  if (!pen || !frame.width || !frame.height) return

  const pixels = ({ left, top, right, bottom }: Area) =>
    [
      left * frame.width,
      top * frame.height,
      (right - left) * frame.width,
      (bottom - top) * frame.height,
    ] as const

  if (!reading) {
    if (blur) blurInto(pen, frame, [0, 0, frame.width, frame.height], PICTURE_BLOCKS)
    else pen.drawImage(frame, 0, 0)
    return
  }

  pen.drawImage(frame, 0, 0)
  if (blur) {
    for (const head of reading.maybeHeads) {
      const [x, y, width, height] = pixels(head)
      const [moreX, moreY] = [width * EXTRA, height * EXTRA]
      const box = [x - moreX, y - moreY, width + 2 * moreX, height + 2 * moreY] as const
      pen.save()
      pen.beginPath()
      pen.ellipse(x + width / 2, y + height / 2, box[2] / 2, box[3] / 2, 0, 0, 2 * Math.PI)
      pen.clip()
      blurInto(pen, frame, box, HEAD_BLOCKS)
      pen.restore()
    }
  }

  // Dark under light, so the outline shows on any background.
  const thin = Math.max(1, frame.width / 700)
  for (const [colour, width] of [
    ['#0c0a1a', thin * 3],
    ['#efecfb', thin * 1.5],
  ] as const) {
    pen.strokeStyle = colour
    pen.lineWidth = width
    for (const head of reading.counted) pen.strokeRect(...pixels(head))
  }
}

/** Shrinks a part of the frame to a few blocks, then stretches it back. The detail is gone. */
function blurInto(
  pen: CanvasRenderingContext2D,
  frame: HTMLCanvasElement,
  box: readonly [number, number, number, number],
  blocks: number,
) {
  const [x, y, width, height] = box
  small.width = blocks
  small.height = Math.max(1, Math.round((blocks * height) / width))
  const smallPen = small.getContext('2d')
  if (!smallPen) return
  smallPen.imageSmoothingQuality = 'high'
  smallPen.drawImage(frame, x, y, width, height, 0, 0, small.width, small.height)
  pen.imageSmoothingEnabled = true
  pen.drawImage(small, x, y, width, height)
}
