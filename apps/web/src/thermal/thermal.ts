/** The page's side of the thermal worker, and what the page makes of its answers. */
import { EngineError } from '../engine/engine'
import type { Answer, FromReader, Picture, Question } from './messages'
import { clearPart, type Box, type Style } from './prepare'
import results from './results.json'

/** The model on the page: three emotions, tested on people from two datasets. */
export const { emotions: EMOTIONS, not_sure: NOT_SURE, rule: RULE } = results.three

export class ThermalReader {
  private worker: Worker | null = null

  /** Reads one picture. The first time, this also downloads the model. */
  ask(question: Question, onProgress: (loaded: number, total: number) => void): Promise<Answer> {
    const worker = (this.worker ??= new Worker(new URL('./reader.ts', import.meta.url), {
      type: 'module',
    }))
    return new Promise((resolve, reject) => {
      worker.onmessage = ({ data }: MessageEvent<FromReader>) => {
        if (data.type === 'progress') onProgress(data.loaded, data.total)
        else if (data.type === 'answer') resolve(data)
        else {
          // A new worker starts clean. This one may still be busy with half a download.
          this.close()
          reject(new EngineError(data.problem))
        }
      }
      worker.onerror = () => {
        this.close()
        reject(new EngineError('unsupported'))
      }
      worker.postMessage(question)
    })
  }

  close() {
    this.worker?.terminate()
    this.worker = null
  }
}

/** The most likely emotion, or null when its score is too low to name it. */
export function mostLikely(scores: number[]): string | null {
  const top = Math.max(...scores)
  if (!RULE.passed || top < NOT_SURE.limit) return null
  return EMOTIONS[scores.indexOf(top)] ?? null
}

/** Larger pictures would only make the page slow. Thermal cameras make small ones. */
export const LONGEST_SIDE = 4000

/** Opens a picture in this browser. Null when it can't be used. */
export async function openPicture(file: Blob): Promise<Picture | null> {
  const image = await createImageBitmap(file, { colorSpaceConversion: 'none' }).catch(() => null)
  if (!image) return null
  const { width, height } = image
  try {
    if (Math.max(width, height) > LONGEST_SIDE || Math.min(width, height) < SMALLEST_BOX)
      return null
    const context = new OffscreenCanvas(width, height).getContext('2d')
    if (!context) return null
    context.drawImage(image, 0, 0)
    return { width, height, rgba: context.getImageData(0, 0, width, height).data }
  } finally {
    image.close()
  }
}

/** The smallest side of the box, in pixels of the picture. */
export const SMALLEST_BOX = 16

/** A box to begin with, in the middle of the part where a head can be. */
export function firstBox(picture: { width: number; height: number }): Box {
  const { left, top, right, bottom } = clearPart(picture)
  const [across, down] = [(right - left) * 0.2, (bottom - top) * 0.1]
  return {
    left: Math.round(left + across),
    top: Math.round(top + down),
    right: Math.round(right - across),
    bottom: Math.round(bottom - down),
  }
}

/** The box between two corners. Null when it is too small, such as after a tap. */
export function boxBetween(
  a: { x: number; y: number },
  b: { x: number; y: number },
  picture: { width: number; height: number },
): Box | null {
  const clear = clearPart(picture)
  const across = (x: number) => Math.min(clear.right, Math.max(clear.left, Math.round(x)))
  const down = (y: number) => Math.min(clear.bottom, Math.max(clear.top, Math.round(y)))
  const box = {
    left: across(Math.min(a.x, b.x)),
    top: down(Math.min(a.y, b.y)),
    right: across(Math.max(a.x, b.x)),
    bottom: down(Math.max(a.y, b.y)),
  }
  const tooSmall = box.right - box.left < SMALLEST_BOX || box.bottom - box.top < SMALLEST_BOX
  return tooSmall ? null : box
}

/** Moves one edge, and keeps it on its own side of the opposite edge. */
export function moveEdge(box: Box, edge: keyof Box, to: number): Box {
  if (edge === 'left') return { ...box, left: Math.min(to, box.right - SMALLEST_BOX) }
  if (edge === 'top') return { ...box, top: Math.min(to, box.bottom - SMALLEST_BOX) }
  if (edge === 'right') return { ...box, right: Math.max(to, box.left + SMALLEST_BOX) }
  return { ...box, bottom: Math.max(to, box.top + SMALLEST_BOX) }
}

export interface ThermalSample {
  /** For links: /thermal-close-up?sample=glasses */
  id: string
  name: string
  url: string
  bytes: number
  style: Style
  /** From the top of the head to the chin, set by eye. */
  box: Box
  title: string
  credit: string
  licence: string
  licencePage: string
  page: string
}

/** Two self-portraits from Wikimedia Commons, not changed. See docs/DATA.md. */
export const THERMAL_SAMPLES: ThermalSample[] = [
  {
    id: 'glasses',
    name: 'Face with glasses',
    url: '/samples/thermal-face-4470ac7f.jpg',
    bytes: 27_979,
    style: 'rainbow',
    box: { left: 240, top: 5, right: 525, bottom: 395 },
    title: 'Thermal image - face - 3',
    credit: 'Jarek Tuszyński',
    licence: 'CC BY-SA 3.0',
    licencePage: 'https://creativecommons.org/licenses/by-sa/3.0/',
    page: 'https://commons.wikimedia.org/wiki/File:Thermal_image_-_face_-_3.jpg',
  },
  {
    id: 'sunglasses',
    name: 'Face with sunglasses',
    url: '/samples/thermal-self-portrait-9c2b0ed4.jpg',
    bytes: 157_461,
    style: 'iron',
    box: { left: 110, top: 0, right: 700, bottom: 525 },
    title: 'Self portrait with thermal imager',
    credit: 'Nadya Peek',
    licence: 'CC BY 2.0',
    licencePage: 'https://creativecommons.org/licenses/by/2.0/',
    page: 'https://commons.wikimedia.org/wiki/File:Self_portrait_with_thermal_imager.jpg',
  },
]
