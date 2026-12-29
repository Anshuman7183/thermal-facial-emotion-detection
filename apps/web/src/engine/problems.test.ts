import { expect, it } from 'vitest'
import { DownloadError, problemOf } from './problems'

it.each<[Error, string]>([
  [new DownloadError('/models/x.onnx'), 'download'],
  [new RangeError('Array buffer allocation failed'), 'memory'],
  [new RangeError('WebAssembly.Memory(): could not allocate memory'), 'memory'],
  [new Error('std::bad_alloc'), 'memory'],
  [new Error('Out of memory'), 'memory'],
  [new Error('no available backend found'), 'unsupported'],
])('%s is a "%s" problem', (error, problem) => {
  expect(problemOf(error, 'unsupported')).toBe(problem)
})
