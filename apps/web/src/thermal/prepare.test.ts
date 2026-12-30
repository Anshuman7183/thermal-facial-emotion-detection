import { describe, expect, it } from 'vitest'
import original from '../../../../training/thermal-emotion/model/colour-tables.json'
import tables from './colour-tables.json'
import { clearPart, prepare, SIZE, STYLES, TABLES, toGrey, toSquare, type Style } from './prepare'
import cases from './python-numbers.json'

/** The same made-up picture as in training/thermal-emotion/6_browser_numbers.py. */
function madeUp(style: Style, [a = 0, b = 0, c = 1]: number[]) {
  const rgba = new Uint8ClampedArray(240 * 320 * 4)
  for (let y = 0; y < 320; y++)
    for (let x = 0; x < 240; x++) {
      const place = (x * a + y * b + Math.floor((x * y) / c)) % 256
      const odd = y % 7 === 0 && x % 5 === 0
      const [r = 0, g = 0, blue = 0] = odd ? [a * 6, b * 6, c * 6] : (TABLES[style][place] ?? [])
      rgba.set([r, g, blue, 255], (y * 240 + x) * 4)
    }
  return rgba
}

describe('the browser prepares a picture exactly like the training', () => {
  it('uses the same colour tables', () => {
    expect(tables).toEqual(original)
    expect(cases.map(({ style }) => style)).toEqual(STYLES)
  })

  it.each(cases)('$style', ({ style, recipe, box, square, sum }) => {
    const [left = 0, top = 0, right = 0, bottom = 0] = box
    const known = style as Style
    const found = prepare(madeUp(known, recipe), 240, 320, known, { left, top, right, bottom })
    expect(found).toHaveLength(SIZE * SIZE)
    expect([...found].filter((_, i) => i % 37 === 0)).toEqual(square)
    expect(found.reduce((total, value) => total + value, 0)).toBe(sum)
  })
})

describe('preparing', () => {
  it('fills a tall box at the sides and does not stretch it', () => {
    const grey = { width: 80, height: 160, values: new Uint8Array(80 * 160).fill(200, 0, 80 * 80) }
    const square = toSquare(grey, { left: 0, top: 0, right: 80, bottom: 160 })
    expect([square[0], square[40], square[100 * 160 + 80], square[159]]).toEqual([100, 200, 0, 100])
  })

  it('gives the warmest colour the brightest grey', () => {
    for (const style of STYLES) {
      const warmest = TABLES[style][255] ?? []
      const { values } = toGrey(Uint8ClampedArray.from([...warmest, 255]), 1, 1, style)
      expect(values[0]).toBeGreaterThan(240)
    }
  })

  it('keeps the head box away from the print of the training camera only', () => {
    expect(clearPart({ width: 240, height: 320 })).toMatchObject({ top: 46, right: 190 })
    expect(clearPart({ width: 640, height: 480 })).toEqual({
      left: 0,
      top: 0,
      right: 640,
      bottom: 480,
    })
  })
})
