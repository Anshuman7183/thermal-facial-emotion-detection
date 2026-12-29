import { describe, expect, it } from 'vitest'
import { heat, thermalColour } from './face'

describe('the drawn face', () => {
  const eyeCorner = heat(0.016, -0.006)
  const forehead = heat(0, -0.044)
  const cheek = heat(0.04, 0.03)
  const nose = heat(0, 0.028)
  const hair = heat(0, -0.09)
  const room = heat(0.2, -0.1)

  it('has warm eye corners and forehead, and a cooler nose and hair', () => {
    expect(eyeCorner).toBeGreaterThan(forehead)
    expect(forehead).toBeGreaterThan(cheek)
    expect(cheek).toBeGreaterThan(nose)
    expect(cheek).toBeGreaterThan(hair)
    expect(hair).toBeGreaterThan(room)
  })

  it('is the same on both sides', () => {
    expect(heat(-0.03, 0.01)).toBe(heat(0.03, 0.01))
  })
})

describe('thermalColour', () => {
  it('goes from deep violet to pale yellow, and stays inside the scale', () => {
    expect(thermalColour(0)).toEqual([0x15, 0x0a, 0x33])
    expect(thermalColour(1)).toEqual([0xfd, 0xf0, 0xa8])
    expect(thermalColour(-5)).toEqual(thermalColour(0))
    expect(thermalColour(5)).toEqual(thermalColour(1))
  })
})
