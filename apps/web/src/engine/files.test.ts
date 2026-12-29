import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { MODEL, RUNTIME } from './files'
import { SAMPLES } from './samples'

const runtime = 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded'

describe('the files the engine downloads', () => {
  it('has the model that was tested, and its hash in the name', () => {
    const file = readFileSync(`public${MODEL.url}`)
    const hash = createHash('sha256').update(file).digest('hex')
    expect(file.length).toBe(MODEL.bytes)
    expect(hash).toBe('901f2b0091e8169632ceb7b7e8781e8ad5681c1adbf649fa278784da410ca0b2')
    expect(MODEL.url).toContain(hash.slice(0, 8))
  })

  it.each(SAMPLES)('has the clip “$name”, with its hash in the name', ({ url, bytes }) => {
    const file = readFileSync(`public${url}`)
    const hash = createHash('sha256').update(file).digest('hex')
    expect(file.length).toBe(bytes)
    expect(bytes).toBeLessThan(5_000_000)
    expect(url).toContain(hash.slice(0, 8))
  })

  it('knows the size of both runtimes', () => {
    expect(statSync(`${runtime}.wasm`).size).toBe(RUNTIME.wasm.bytes)
    expect(statSync(`${runtime}.asyncify.wasm`).size).toBe(RUNTIME.webgpu.bytes)
  })
})
