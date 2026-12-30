/**
 * Runs the model away from the page, so the page never freezes.
 * A frame comes in, and class totals and head positions go out. The frame is dropped right away.
 */
import type { InferenceSession, Tensor } from 'onnxruntime-web'
import { keepHeadsAndFaces, mergeDoubles, MODEL_SIZE, PARTS, toBoxes, type Part } from './boxes'
import { countFrame, type Reading } from './counting'
import { MODEL, RUNTIME, type Runner } from './files'
import type { EngineInfo, FromWorker, ReadOptions, ToWorker } from './messages'
import { DownloadError, problemOf } from './problems'
import { download, hasGraphicsCard, openModel } from './runtime'

interface Engine extends EngineInfo {
  session: InferenceSession
  newTensor: (values: Float32Array) => Tensor
}

const PIXELS = MODEL_SIZE * MODEL_SIZE
const canvas = new OffscreenCanvas(MODEL_SIZE, MODEL_SIZE)
const picture = canvas.getContext('2d', { willReadFrequently: true })
const values = new Float32Array(3 * PIXELS)

let model: Uint8Array | null = null
let engine: Engine | null = null

const say = (message: FromWorker) => {
  self.postMessage(message)
}

async function start(runner: Runner): Promise<Engine> {
  const files = [RUNTIME[runner], ...(model ? [] : [MODEL])]
  const total = files.reduce((sum, file) => sum + file.bytes, 0)
  let loaded = 0
  const onBytes = (count: number) => {
    loaded += count
    say({ type: 'progress', loaded, total })
  }
  const [runtime, newModel] = await Promise.all(files.map((file) => download(file, onBytes)))
  if (!runtime) throw new DownloadError()
  if (newModel) model = newModel
  if (!model) throw new DownloadError()

  const { ort, session, threads } = await openModel(runner, runtime, model)
  const started: Engine = {
    runner,
    threads,
    session,
    newTensor: (input) => new ort.Tensor('float32', input, [1, 3, MODEL_SIZE, MODEL_SIZE]),
  }
  // The first run is slow, and it shows if this computer can really do it.
  await run(started)
  return started
}

/** Tries the graphics card first, then plain WebAssembly. */
async function load(only?: Runner): Promise<Engine> {
  const tryGraphicsCard = only ? only === 'webgpu' : await hasGraphicsCard()
  if (!tryGraphicsCard) return start('wasm')
  try {
    return await start('webgpu')
  } catch (error) {
    if (only) throw error
    return start('wasm')
  }
}

/** One pass of the model over `values`. */
async function run({ session, newTensor }: Engine): Promise<Float32Array[]> {
  const { output0 } = await session.run({ images: newTensor(values) })
  return keepHeadsAndFaces(output0?.data as Float32Array)
}

/** Stretches one part of the frame to the square the model wants, as red, green, blue from 0 to 1. */
function fillValues(frame: ImageBitmap, part: Part) {
  if (!picture) throw new Error('No canvas')
  picture.drawImage(
    frame,
    part.left * frame.width,
    part.top * frame.height,
    (part.right - part.left) * frame.width,
    (part.bottom - part.top) * frame.height,
    0,
    0,
    MODEL_SIZE,
    MODEL_SIZE,
  )
  const { data } = picture.getImageData(0, 0, MODEL_SIZE, MODEL_SIZE)
  for (let i = 0; i < PIXELS; i++) {
    values[i] = (data[i * 4] ?? 0) / 255
    values[i + PIXELS] = (data[i * 4 + 1] ?? 0) / 255
    values[i + 2 * PIXELS] = (data[i * 4 + 2] ?? 0) / 255
  }
}

function forgetPicture() {
  picture?.clearRect(0, 0, MODEL_SIZE, MODEL_SIZE)
  values.fill(0)
}

async function readFrame(
  frame: ImageBitmap,
  { size, board, area }: ReadOptions,
  using: Engine,
): Promise<Reading> {
  const boxes = []
  for (const part of PARTS[size]) {
    fillValues(frame, part)
    boxes.push(...toBoxes(await run(using), part))
  }
  return countFrame(mergeDoubles(boxes), board, area)
}

async function read(frame: ImageBitmap, options: ReadOptions): Promise<Reading> {
  if (!engine) throw new Error('Not loaded')
  try {
    return await readFrame(frame, options, engine)
  } catch (error) {
    // A graphics card can stop halfway, for example when a laptop sleeps.
    if (engine.runner !== 'webgpu') throw error
    engine = await start('wasm')
    say({ type: 'ready', info: { runner: engine.runner, threads: engine.threads } })
    return await readFrame(frame, options, engine)
  } finally {
    frame.close()
    forgetPicture()
  }
}

self.onmessage = async ({ data }: MessageEvent<ToWorker>) => {
  try {
    if (data.type === 'load') {
      engine = await load(data.runner)
      say({ type: 'ready', info: { runner: engine.runner, threads: engine.threads } })
    } else {
      say({ type: 'reading', reading: await read(data.frame, data) })
    }
  } catch (error) {
    say({
      type: 'problem',
      problem: problemOf(error, data.type === 'load' ? 'unsupported' : 'stopped'),
    })
  }
}
