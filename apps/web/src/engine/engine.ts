/** The page's side of the worker. It holds one worker, and sends it one frame at a time. */
import type { Reading } from './counting'
import type { Runner } from './files'
import type { EngineInfo, FromWorker, ReadOptions, ToWorker } from './messages'
import type { EngineProblem } from './problems'

export class EngineError extends Error {
  constructor(readonly problem: EngineProblem) {
    super(problem)
  }
}

interface Waiting {
  resolve: (message: FromWorker) => void
  reject: (error: EngineError) => void
}

export class Engine {
  info: EngineInfo | null = null
  onProgress: (loaded: number, total: number) => void = () => undefined

  private readonly worker: Worker
  private waiting: Waiting | null = null
  private loading: Promise<unknown> | null = null

  constructor() {
    this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    this.worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
      this.hear(data)
    }
    // The worker itself could not start, or it ran out of memory.
    this.worker.onerror = () => {
      this.hear({ type: 'problem', problem: this.info ? 'stopped' : 'unsupported' })
    }
  }

  /** Downloads and starts the model. Leave `runner` out to let the computer decide. */
  async load(runner?: Runner): Promise<void> {
    await (this.loading ??= this.ask({ type: 'load', runner }))
  }

  /** Reads one frame. The frame moves to the worker, which drops it as soon as it is read. */
  async read(frame: ImageBitmap, options: ReadOptions): Promise<Reading> {
    const answer = await this.ask({ type: 'read', frame, ...options }, [frame])
    if (answer.type !== 'reading') throw new EngineError('stopped')
    return answer.reading
  }

  close() {
    this.worker.terminate()
    this.waiting = null
  }

  private ask(message: ToWorker, move: Transferable[] = []): Promise<FromWorker> {
    if (this.waiting) throw new Error('The last frame is not finished')
    return new Promise((resolve, reject) => {
      this.waiting = { resolve, reject }
      this.worker.postMessage(message, move)
    })
  }

  private hear(message: FromWorker) {
    if (message.type === 'progress') {
      this.onProgress(message.loaded, message.total)
      return
    }
    if (message.type === 'ready') {
      const first = this.info === null
      this.info = message.info
      // Later on, "ready" only means a switch to WebAssembly while a frame is still being read.
      if (!first) return
    }
    const { waiting } = this
    this.waiting = null
    if (message.type === 'problem') waiting?.reject(new EngineError(message.problem))
    else waiting?.resolve(message)
  }
}
