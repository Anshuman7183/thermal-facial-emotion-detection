/** The files the engine downloads. They all come from our own site. files.test.ts checks the sizes. */
import wasmLoader from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url'
import wasmFile from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import gpuLoader from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url'
import gpuFile from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url'

export interface BigFile {
  url: string
  bytes: number
}

/** The name holds the start of the file's SHA-256, so a changed model gets a new address. */
export const MODEL: BigFile = {
  url: '/models/deimv2-wholebody34-n-901f2b00.onnx',
  bytes: 15_378_138,
}

/** Our own model for the thermal page. See docs/MODEL-CARD.md. */
export const THERMAL_MODEL: BigFile = {
  url: '/models/thermal-emotion-6c751c4f.onnx',
  bytes: 16_580_025,
}

export type Runner = 'webgpu' | 'wasm'

/** ONNX Runtime comes in two builds. A visitor downloads only the one their computer can use. */
export const RUNTIME: Record<Runner, BigFile & { loader: string }> = {
  webgpu: { url: gpuFile, bytes: 28_747_738, loader: gpuLoader },
  wasm: { url: wasmFile, bytes: 14_848_852, loader: wasmLoader },
}
