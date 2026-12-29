import { describe, expect, it } from 'vitest'
import { CAMERAS, facePixels } from './distance'

describe('facePixels', () => {
  it.each([
    [1, 52.8],
    [3, 17.6],
    [8, 6.6],
  ])('thermal camera at %d m gives %d pixels', (metres, pixels) => {
    expect(facePixels(CAMERAS.thermal, metres)).toBeCloseTo(pixels, 1)
    expect(facePixels(CAMERAS.thermal, metres).toFixed(1)).toBe(pixels.toFixed(1))
  })

  it('4K normal camera at 8 m gives 51.4 pixels', () => {
    expect(facePixels(CAMERAS.normal, 8).toFixed(1)).toBe('51.4')
  })

  it('halves when the distance doubles', () => {
    expect(facePixels(CAMERAS.thermal, 4)).toBeCloseTo(facePixels(CAMERAS.thermal, 2) / 2, 10)
  })
})
