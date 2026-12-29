/**
 * Runs the exported "looking down" files in Chrome, with WebGPU and with WebAssembly, and compares
 * the answers with Python's. Step 8 in training/looking-down makes the folder.
 *
 *   node scripts/try-model.ts <data folder>/runs/onnx
 */
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const folder = process.argv[2] ?? '.'
const runtime = 'node_modules/onnxruntime-web/dist'
const wanted = JSON.parse(await readFile(join(folder, 'try.json'), 'utf8')) as number[]
const files = (await readdir(folder)).filter((name) => name.endsWith('.onnx'))

/** Runs inside the page. */
async function answer(options: { file: string; runner: 'webgpu' | 'wasm'; count: number }) {
  const ort = (await import(
    `/ort.${options.runner === 'webgpu' ? 'webgpu' : 'wasm'}.min.mjs`
  )) as typeof import('onnxruntime-web')
  ort.env.wasm.wasmPaths = '/'
  const pixels = new Uint8Array(await (await fetch('/try.bin')).arrayBuffer())
  const heads = Float32Array.from(pixels, (value) => value / 255)
  const session = await ort.InferenceSession.create(`/${options.file}`, {
    executionProviders: [options.runner],
    logSeverityLevel: 3,
  })
  const times: number[] = []
  let answers: number[] = []
  for (let i = 0; i < 12; i++) {
    const from = performance.now()
    const input = new ort.Tensor('float32', heads, [options.count, 3, 128, 128])
    const { down } = await session.run({ heads: input })
    answers = Array.from((await down?.getData()) as Float32Array)
    if (i > 1) times.push(performance.now() - from)
  }
  return { answers, ms: times.sort((a, b) => a - b)[times.length >> 1] ?? NaN }
}

const browser = await chromium.launch({ channel: 'chrome' })
const context = await browser.newContext()
// Nothing goes over the network: every file comes from this computer.
await context.route('http://localhost/**', async (route) => {
  const name = new URL(route.request().url()).pathname.slice(1)
  if (!name) return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
  const type = name.endsWith('.mjs') ? 'text/javascript' : 'application/octet-stream'
  const from = /^(ort|try\.)/.exec(name)?.[0] === 'ort' ? runtime : folder
  return route.fulfill({
    contentType: name.endsWith('.wasm') ? 'application/wasm' : type,
    body: await readFile(join(from, name)),
    // Lets WebAssembly use more than one thread, as on the site.
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  })
})
for (const file of files) {
  for (const runner of ['webgpu', 'wasm'] as const) {
    const page = await context.newPage()
    await page.goto('http://localhost/')
    try {
      const { answers, ms } = await page.evaluate(answer, { file, runner, count: wanted.length })
      const far = Math.max(...answers.map((value, i) => Math.abs(value - (wanted[i] ?? NaN))))
      console.log(`${file} ${runner}: ${ms.toFixed(0)} ms, largest difference ${far.toFixed(4)}`)
    } catch (error) {
      console.log(`${file} ${runner}: does not work. ${String(error).slice(0, 200)}`)
    }
    await page.close()
  }
}
await browser.close()
