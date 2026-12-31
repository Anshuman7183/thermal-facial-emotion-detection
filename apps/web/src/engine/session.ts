/**
 * One sitting with the class view: open a video or the webcam, read frames, keep the totals.
 * The page shows `state` and calls the methods. Nothing here is saved or sent.
 */
import type { Area, ClassSize } from './boxes'
import type { Reading, Totals } from './counting'
import { Engine, EngineError } from './engine'
import type { EngineInfo } from './messages'
import { addFrame, type Minute } from './minutes'
import { drawPicture } from './picture'
import type { EngineProblem } from './problems'
import { boardStep, PLACES } from './room'
import type { Sample } from './samples'
import { READ_EVERY } from './settings'

export type Problem =
  | EngineProblem
  | 'no-camera'
  | 'camera-refused'
  | 'camera-busy'
  | 'camera-stopped'
  | 'bad-video'
  | 'no-sample'
  | 'no-frame'

export type Source = 'file' | 'webcam' | 'sample'

/** What to say when a picture does not come. */
const NO_PICTURE: Record<Source, Problem> = {
  file: 'bad-video',
  webcam: 'camera-busy',
  sample: 'no-sample',
}

export type Phase = 'choose' | 'opening' | 'setup' | 'loading' | 'running' | 'paused'

export interface State {
  phase: Phase
  source: Source | null
  problem: Problem | null
  /** The video came to its end by itself. */
  ended: boolean
  download: { loaded: number; total: number } | null
  engine: EngineInfo | null
  /** An index in PLACES. */
  place: number
  size: ClassSize
  area: Area | null
  blur: boolean
  totals: Totals | null
  /** Milliseconds from the moment a frame was taken to its totals. */
  frameTime: number | null
  minutes: Minute[]
  /** The last run that was started. Its totals stay after Stop, until the next start. */
  run: Run | null
}

/** One run of counting, which can become a lesson. */
export interface Run {
  id: string
  source: Source
  startedAt: string
  /** The time of the last frame. */
  seconds: number
}

const FIRST_STATE: State = {
  phase: 'choose',
  source: null,
  problem: null,
  ended: false,
  download: null,
  engine: null,
  place: 0,
  size: 'large',
  area: null,
  blur: true,
  totals: null,
  frameTime: null,
  minutes: [],
  run: null,
}

const PREVIEW_EVERY = 250

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function cameraProblem(error: unknown): Problem {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'camera-refused'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'no-camera'
  return 'camera-busy'
}

export class ClassSession {
  private state = FIRST_STATE
  private readonly listeners = new Set<() => void>()

  private engine: Engine | null = null
  private readonly video = document.createElement('video')
  private camera: MediaStream | null = null
  private fileAddress = ''
  /** The set-up from before a sample clip, which brings its own. It comes back afterwards. */
  private ownSetUp: Pick<State, 'place' | 'size'> | null = null

  /** Goes up at every open, start, pause and stop. Older work then knows that it is out of date. */
  private turn = 0
  /** Goes up when a video or the webcam closes. */
  private sitting = 0
  /** The frame that the worker is reading now. */
  private busy: Promise<unknown> = Promise.resolve()

  private screen: HTMLCanvasElement | null = null
  /** The frame on the screen, and what was found in it. Kept only while it is shown. */
  private shown = document.createElement('canvas')
  private reading: Reading | null = null
  /** The frame that is being read. It is shown once its heads are known, so they can be blurred. */
  private next = document.createElement('canvas')

  /** Webcam and sample: seconds counted before the last pause, and when counting went on. */
  private secondsBefore = 0
  private countingSince = 0

  constructor() {
    this.video.muted = true
    this.video.playsInline = true
    // Without this, the browser says it is ready before it has a picture, and we would read black.
    this.video.preload = 'auto'
    // Safari gives the picture of a video only while the video is in the page. So it is, very small.
    this.video.ariaHidden = 'true'
    this.video.style.cssText =
      'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:0.01;pointer-events:none'
  }

  getState = () => this.state

  subscribe = (tell: () => void) => {
    this.listeners.add(tell)
    return () => {
      this.listeners.delete(tell)
    }
  }

  /** Where to draw. */
  showOn(screen: HTMLCanvasElement | null) {
    this.screen = screen
    this.draw()
  }

  setPlace(place: number) {
    this.set({ place })
  }

  setSize(size: ClassSize) {
    this.set({ size })
  }

  setArea(area: Area | null) {
    this.set({ area })
  }

  setBlur(blur: boolean) {
    this.set({ blur })
    this.draw()
  }

  async openFile(file: File) {
    const turn = this.beginOpening('file')
    this.fileAddress = URL.createObjectURL(file)
    this.video.src = this.fileAddress
    await this.waitForPicture(turn)
  }

  /** Downloads a sample clip and plays it again and again, with the right set-up for it. */
  async openSample({ url, place, size }: Sample) {
    const turn = this.beginOpening('sample')
    this.ownSetUp = { place: this.state.place, size: this.state.size }
    this.set({ place: PLACES.indexOf(place), size })
    this.video.src = url
    this.video.loop = true
    await this.waitForPicture(turn)
  }

  async openWebcam() {
    const turn = this.beginOpening('webcam')
    let camera: MediaStream
    try {
      camera = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          facingMode: { ideal: 'environment' },
        },
      })
    } catch (error) {
      // Without a secure address there is no `mediaDevices` at all, which ends up here too.
      if (turn === this.turn) this.close(cameraProblem(error))
      return
    }
    if (turn !== this.turn) {
      camera.getTracks().forEach((track) => {
        track.stop()
      })
      return
    }
    this.camera = camera
    camera.getVideoTracks()[0]?.addEventListener('ended', () => {
      if (this.camera === camera) this.close('camera-stopped')
    })
    this.video.srcObject = camera
    this.video.play().catch(() => undefined)
    await this.waitForPicture(turn)
  }

  /** Downloads the model if needed, then counts from the beginning. */
  async start() {
    const turn = ++this.turn
    this.set({ phase: 'loading', problem: null })
    const engine = (this.engine ??= new Engine())
    engine.onProgress = (loaded, total) => {
      this.set({ download: { loaded, total } })
    }
    try {
      await engine.load()
    } catch (error) {
      this.dropEngine()
      if (turn === this.turn) this.set({ phase: 'setup', problem: problemOf(error) })
      return
    }
    this.set({ download: null, engine: engine.info })
    if (turn !== this.turn) return
    this.secondsBefore = 0
    this.set({
      totals: null,
      frameTime: null,
      minutes: [],
      ended: false,
      run: this.state.source && {
        id: crypto.randomUUID(),
        source: this.state.source,
        startedAt: new Date().toISOString(),
        seconds: 0,
      },
    })
    this.go()
  }

  pause() {
    this.turn++
    this.secondsBefore = this.seconds()
    this.video.pause()
    this.set({ phase: 'paused' })
  }

  /** Starts reading frames, or goes on after a pause. */
  go() {
    const turn = ++this.turn
    this.countingSince = performance.now()
    this.set({ phase: 'running' })
    this.video.play().catch(() => undefined)
    void this.readFrames(turn)
  }

  /** Turns the webcam off, closes the video and clears the picture. The totals stay. */
  stop() {
    this.close(null)
  }

  /** The page is closing. */
  dispose() {
    this.close(null)
    this.dropEngine()
  }

  private set(change: Partial<State>) {
    this.state = { ...this.state, ...change }
    this.listeners.forEach((tell) => {
      tell()
    })
  }

  private beginOpening(source: Source): number {
    this.close(null)
    document.body.append(this.video)
    this.set({ phase: 'opening', source, area: null })
    return this.turn
  }

  private async waitForPicture(turn: number) {
    const opened = await new Promise<boolean>((resolve) => {
      this.video.onloadeddata = () => {
        resolve(this.video.videoWidth > 0)
      }
      this.video.onerror = () => {
        resolve(false)
      }
    })
    if (turn !== this.turn) return
    if (!opened) {
      this.close(this.state.source && NO_PICTURE[this.state.source])
      return
    }
    this.video.onerror = () => {
      this.close(this.state.source && NO_PICTURE[this.state.source])
    }
    this.set({ phase: 'setup' })
    void this.preview()
  }

  /** Shows the picture before counting starts, so the camera can be aimed. */
  private async preview() {
    const { sitting } = this
    while (sitting === this.sitting && ['setup', 'loading'].includes(this.state.phase)) {
      this.take(this.shown)
      this.reading = null
      this.draw()
      if (this.state.source !== 'webcam') return
      await wait(PREVIEW_EVERY)
    }
  }

  private async readFrames(turn: number) {
    while (turn === this.turn) {
      await this.busy
      if (turn !== this.turn) return
      const started = performance.now()
      const seconds = this.seconds()
      try {
        if (!this.take(this.next)) {
          this.close('no-frame')
          return
        }
        const frame = await createImageBitmap(this.next)
        const { size, place, area } = this.state
        const reading = this.read(frame, { size, area, board: boardStep(place) })
        this.busy = reading.catch(() => undefined)
        const found = await reading
        if (turn !== this.turn) return
        this.keep(found, seconds, performance.now() - started)
      } catch (error) {
        if (turn !== this.turn) return
        this.dropEngine()
        this.close(problemOf(error))
        return
      }
      await wait(Math.max(0, READ_EVERY - (performance.now() - started)))
      if (turn === this.turn && this.video.ended) {
        this.close(null)
        this.set({ ended: true })
      }
    }
  }

  private read(...[frame, options]: Parameters<Engine['read']>): Promise<Reading> {
    if (!this.engine) throw new EngineError('stopped')
    return this.engine.read(frame, options)
  }

  private keep(reading: Reading, seconds: number, frameTime: number) {
    ;[this.shown, this.next] = [this.next, this.shown]
    this.reading = reading
    this.draw()
    this.set({
      totals: reading.totals,
      frameTime,
      minutes: addFrame(this.state.minutes, seconds, reading.totals),
      run: this.state.run && { ...this.state.run, seconds },
      engine: this.engine?.info ?? null,
    })
  }

  /** Copies the current picture of the video. False when the browser does not give it. */
  private take(canvas: HTMLCanvasElement): boolean {
    canvas.width = this.video.videoWidth
    canvas.height = this.video.videoHeight
    const pen = canvas.getContext('2d')
    pen?.drawImage(this.video, 0, 0)
    // A see-through pixel means that nothing was drawn. Counting that would give a false 0.
    return pen?.getImageData(0, 0, 1, 1).data[3] === 255
  }

  private draw() {
    if (this.screen) drawPicture(this.screen, this.shown, this.reading, this.state.blur)
  }

  /** Where we are in the lesson. */
  private seconds(): number {
    if (this.state.source === 'file') return this.video.currentTime
    if (this.state.phase !== 'running') return this.secondsBefore
    return this.secondsBefore + (performance.now() - this.countingSince) / 1000
  }

  private close(problem: Problem | null) {
    this.turn++
    this.sitting++
    this.video.onloadeddata = null
    this.video.onerror = null
    this.video.pause()
    this.camera?.getTracks().forEach((track) => {
      track.stop()
    })
    this.camera = null
    this.video.srcObject = null
    this.video.loop = false
    this.video.remove()
    if (this.video.hasAttribute('src')) {
      this.video.removeAttribute('src')
      this.video.load()
    }
    if (this.fileAddress) URL.revokeObjectURL(this.fileAddress)
    this.fileAddress = ''
    // A canvas without a size holds no picture.
    this.shown.width = 0
    this.next.width = 0
    this.reading = null
    this.draw()
    this.set({
      phase: 'choose',
      source: null,
      problem,
      ended: false,
      download: null,
      ...this.ownSetUp,
    })
    this.ownSetUp = null
  }

  private dropEngine() {
    this.engine?.close()
    this.engine = null
    this.busy = Promise.resolve()
    this.set({ engine: null, download: null })
  }
}

function problemOf(error: unknown): Problem {
  return error instanceof EngineError ? error.problem : 'stopped'
}
