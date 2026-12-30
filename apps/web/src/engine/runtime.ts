/** Downloads and starts models. The class view and the thermal page share it, each in its worker. */
import { RUNTIME, type BigFile, type Runner } from './files'
import { DownloadError } from './problems'

/** Downloads one file, and checks that all of it arrived. */
export async function download({ url, bytes }: BigFile, onBytes: (count: number) => void) {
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
export async function hasGraphicsCard(): Promise<boolean> {
  if (!('gpu' in navigator)) return false
  const adapter = await navigator.gpu.requestAdapter().catch(() => null)
  return adapter !== null && !adapter.info.isFallbackAdapter
}

/** Starts a model with files that are already here. */
export async function openModel(runner: Runner, runtime: Uint8Array, model: Uint8Array) {
  const ort =
    runner === 'webgpu'
      ? await import('onnxruntime-web/webgpu')
      : await import('onnxruntime-web/wasm')
  ort.env.wasm.wasmBinary = runtime
  ort.env.wasm.wasmPaths = { mjs: RUNTIME[runner].loader }
  const session = await ort.InferenceSession.create(model, {
    executionProviders: [runner],
    // Errors only. The warnings are about speed, and they fill the console.
    logSeverityLevel: 3,
  })
  return { ort, session, threads: runner === 'wasm' ? (ort.env.wasm.numThreads ?? 1) : 1 }
}
