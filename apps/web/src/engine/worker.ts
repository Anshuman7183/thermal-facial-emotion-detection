/**
 * Runs the model away from the page, so the page never freezes.
 * A frame comes in, and class totals and head positions go out. The frame is dropped right away.
 */
import type { InferenceSession, Tensor } from 'onnxruntime-web'
import { keepHeadsAndFaces, mergeDoubles, MODEL_SIZE, PARTS, toBoxes, type Part } from './boxes'
import { countFrame, type Reading } from './counting'
import { MODEL, RUNTIME, type BigFile, type Runner } from './files'
import type { EngineInfo, EngineProblem, FromWorker, ReadOptions, ToWorker } from './messages'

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

class DownloadError extends Error {}

/** Downloads one file, and checks that all of it arrived. */
async function download({ url, bytes }: BigFile, onBytes: (count: number) => void) {
  const response = await fetch(url).catch(() => null)
  if (!response?.ok || !response.body) throw new DownloadError(url)
  const file = new Uint8Array(bytes)
  const reader = response.body.getReader()
  let at = 0
  for (;;) {
    const { done, value } = await reader.read().catch(() => {
      throw new DownloadError(url)
    })
    if (done) break
    if (at + value.length > bytes) throw new DownloadError(url)
    file.set(value, at)
    at += value.length
    onBytes(value.length)
  }
  if (at !== bytes) throw new DownloadError(url)
  return file
}

/** Is there a real graphics card? A software one is slower than plain WebAssembly. */
async function hasGraphicsCard(): Promise<boolean> {
  if (!('gpu' in navigator)) return false
  const adapter = await navigator.gpu.requestAdapter().catch(() => null)
  return adapter !== null && !adapter.info.isFallbackAdapter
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

  const ort =
    runner === 'webgpu'
      ? await import('onnxruntime-web/webgpu')
      : await import('onnxruntime-web/wasm')
  ort.env.wasm.wasmBinary = runtime
  ort.env.wasm.wasmPaths = { mjs: RUNTIME[runner].loader }
  const session = await ort.InferenceSession.create(model, { executionProviders: [runner] })
  const started: Engine = {
    runner,
    threads: runner === 'wasm' ? (ort.env.wasm.numThreads ?? 1) : 1,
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
    0,
    part.width * frame.width,
    frame.height,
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

function problemOf(error: unknown, otherwise: EngineProblem): EngineProblem {
  if (error instanceof DownloadError) return 'download'
  if (error instanceof RangeError || /memory|alloc/i.test(String(error))) return 'memory'
  return otherwise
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
