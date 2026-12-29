/**
 * Measures the class view's model: download size, load time and time per frame.
 * It uses the site's own built worker, in the Chrome that is installed on this computer.
 *
 *   pnpm build; pnpm preview --port 4173     in one window
 *   node scripts/measure.ts                  in another, or add the address of another site
 */
import { get as getHttp } from 'node:http'
import { get as getHttps } from 'node:https'
import { cpus, totalmem } from 'node:os'
import { readFile } from 'node:fs/promises'
import { chromium, type Page } from '@playwright/test'
import type { ClassSize } from '../src/engine/boxes.ts'
import type { FromWorker, ToWorker } from '../src/engine/messages.ts'

const WARM_UP = 3
const FRAMES = 20
const PICTURE = 'e2e/pictures/nasa-sts125-crew.jpg'

const site = new URL(process.argv[2] ?? 'http://localhost:4173').origin
/** Lets the script into a Vercel preview, which otherwise asks for a login. */
const secret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET
const pass: Record<string, string> = secret
  ? { 'x-vercel-protection-bypass': secret, 'x-vercel-skip-toolbar': '1' }
  : {}

/** The size of one file as it travels, so after compression. */
function sizeOnTheWay(url: string): Promise<number> {
  const get = url.startsWith('https:') ? getHttps : getHttp
  const headers = { 'accept-encoding': 'gzip, deflate, br, zstd', ...pass }
  return new Promise((resolve, reject) => {
    get(url, { headers }, (response) => {
      let bytes = 0
      if (response.statusCode !== 200) reject(new Error(`${String(response.statusCode)} ${url}`))
      response.on('data', (part: Buffer) => (bytes += part.length))
      response.on('end', () => {
        resolve(bytes)
      })
    }).on('error', reject)
  })
}

/** Runs inside the page. Loads the model in a new worker, then times whole frames. */
async function timeInPage(options: {
  worker: string
  runner: 'webgpu' | 'wasm'
  picture: string
  warmUp: number
  frames: number
}) {
  const worker = new Worker(options.worker, { type: 'module' })
  const ask = (message: ToWorker, give: Transferable[] = []) =>
    new Promise<FromWorker>((resolve, reject) => {
      worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
        if (data.type === 'problem') reject(new Error(data.problem))
        else if (data.type !== 'progress') resolve(data)
      }
      worker.postMessage(message, give)
    })

  // A full HD picture, like one frame of a class video.
  const bytes = Uint8Array.from(atob(options.picture), (letter) => letter.charCodeAt(0))
  const image = await createImageBitmap(new Blob([bytes]))
  const canvas = new OffscreenCanvas(1920, 1080)
  canvas.getContext('2d')?.drawImage(image, 0, 0, 1920, 1080)

  const start = performance.now()
  const ready = await ask({ type: 'load', runner: options.runner })
  const load = performance.now() - start
  if (ready.type !== 'ready') throw new Error('The model did not load')

  const times: Record<ClassSize, number[]> = { small: [], large: [], room: [] }
  for (const size of ['small', 'large', 'room'] as const) {
    for (let i = 0; i < options.warmUp + options.frames; i++) {
      const from = performance.now()
      const frame = await createImageBitmap(canvas)
      const answer = await ask({ type: 'read', frame, size, board: 0, area: null }, [frame])
      if (answer.type !== 'reading') throw new Error('The model changed runner halfway')
      if (i >= options.warmUp) times[size].push(performance.now() - from)
    }
  }
  worker.terminate()
  const info = options.runner === 'webgpu' && (await navigator.gpu.requestAdapter())?.info
  return {
    load,
    times,
    threads: ready.info.threads,
    card: info ? `${info.vendor} ${info.architecture}` : '',
  }
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = sorted.length / 2
  return ((sorted[Math.ceil(middle) - 1] ?? NaN) + (sorted[Math.floor(middle)] ?? NaN)) / 2
}

/** The names of the built files, found by following the links from the home page. */
async function builtFiles(on: Page) {
  const read = (url: string) => on.evaluate(async (from) => (await fetch(from)).text(), url)
  const find = (text: string, name: RegExp) => {
    const file = name.exec(text)?.[0]
    if (!file) throw new Error(`Not found: ${String(name)}`)
    return `/assets/${file}`
  }
  const index = await read(find(await on.content(), /index-[\w-]+\.js/))
  const worker = find(index, /worker-[\w-]+\.js/)
  const code = await read(worker)
  return {
    worker,
    model: /\/models\/[\w.-]+\.onnx/.exec(code)?.[0] ?? '',
    webgpu: [
      find(code, /ort-wasm-simd-threaded\.asyncify-[\w-]+\.wasm/),
      find(code, /ort-wasm-simd-threaded\.asyncify-[\w-]+\.mjs/),
      find(code, /ort\.webgpu\.min-[\w-]+\.js/),
    ],
    wasm: [
      find(code, /ort-wasm-simd-threaded-[\w-]+\.wasm/),
      find(code, /ort-wasm-simd-threaded-[\w-]+\.mjs/),
      find(code, /ort\.wasm\.min-[\w-]+\.js/),
    ],
  }
}

const picture = await readFile(PICTURE, 'base64')
const browser = await chromium.launch({ channel: 'chrome' })
console.log(`Site: ${site}`)
console.log(`Computer: ${cpus()[0]?.model.trim() ?? '?'}, ${String(cpus().length)} logical cores`)
console.log(`Memory: ${(totalmem() / 2 ** 30).toFixed(0)} GB. Chrome ${browser.version()}`)
console.log(`Date: ${new Date().toLocaleDateString('en-GB')}`)

for (const runner of ['webgpu', 'wasm'] as const) {
  // A new context has an empty cache, like a first visit.
  const context = await browser.newContext({ extraHTTPHeaders: pass })
  const tab = await context.newPage()
  // This page loads nothing that could get in the way.
  await tab.goto(`${site}/lessons`)
  const files = await builtFiles(tab)
  const sizes = await Promise.all(
    [files.model, files.worker, ...files[runner]].map((file) => sizeOnTheWay(site + file)),
  )
  const total = sizes.reduce((sum, bytes) => sum + bytes, 0)
  const result = await tab.evaluate(timeInPage, {
    worker: files.worker,
    runner,
    picture,
    warmUp: WARM_UP,
    frames: FRAMES,
  })
  console.log(`\n${runner} ${result.card || `${String(result.threads)} threads`}`)
  console.log(`  Download: ${(total / 1e6).toFixed(1)} MB (model ${String(sizes[0])} bytes)`)
  console.log(`  Load, with the download: ${(result.load / 1000).toFixed(1)} s`)
  for (const [size, times] of Object.entries(result.times)) {
    const show = (ms: number) => `${ms.toFixed(0)} ms`
    console.log(
      `  ${size}: median ${show(median(times))}, from ${show(Math.min(...times))} to ${show(Math.max(...times))}, ${String(times.length)} frames`,
    )
  }
  await context.close()
}
await browser.close()
