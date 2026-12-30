/** The thermal page's worker. It downloads the model at the first question, and keeps no picture. */
import { RUNTIME, THERMAL_MODEL } from '../engine/files'
import { DownloadError, problemOf } from '../engine/problems'
import { download, openModel } from '../engine/runtime'
import type { Answer, FromReader, Question } from './messages'
import { prepare, SIZE } from './prepare'

type Model = Awaited<ReturnType<typeof openModel>>

let model: Model | null = null

const say = (message: FromReader) => {
  self.postMessage(message)
}

/** One small picture at a time is quick without a graphics card, and that download is smaller. */
async function start(): Promise<Model> {
  const files = [RUNTIME.wasm, THERMAL_MODEL]
  const total = files.reduce((sum, file) => sum + file.bytes, 0)
  let loaded = 0
  const [runtime, weights] = await Promise.all(
    files.map((file) =>
      download(file, (count) => {
        loaded += count
        say({ type: 'progress', loaded, total })
      }),
    ),
  )
  if (!runtime || !weights) throw new DownloadError()
  return openModel('wasm', runtime, weights)
}

async function read({ ort, session }: Model, question: Question): Promise<Answer> {
  const { rgba, width, height, style, box } = question
  const square = prepare(rgba, width, height, style, box)
  const picture = new ort.Tensor('float32', Float32Array.from(square), [1, 1, SIZE, SIZE])
  const { scores } = await session.run({ picture })
  return { square, scores: [...(scores?.data as Float32Array)] }
}

self.onmessage = async ({ data }: MessageEvent<Question>) => {
  try {
    model ??= await start()
    say({ type: 'answer', ...(await read(model, data)) })
  } catch (error) {
    say({ type: 'problem', problem: problemOf(error, model ? 'stopped' : 'unsupported') })
  }
}
