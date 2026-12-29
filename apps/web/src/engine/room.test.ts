import { describe, expect, it } from 'vitest'
import { boardStep, PLACES, stepsApart } from './room'

describe('boardStep', () => {
  // Steps: 0 faces the camera, 2 shows the person's right side, 4 the back, 6 the left side.
  it.each([
    ['At the board', 0],
    ['Front right corner', 7],
    ['Right wall', 6],
    ['Back right corner', 5],
    ['Back wall', 4],
    ['Back left corner', 3],
    ['Left wall', 2],
    ['Front left corner', 1],
  ] as const)('%s: facing the board is step %d', (name, step) => {
    expect(boardStep(PLACES.indexOf(name))).toBe(step)
  })

  it('agrees with a plan of the room', () => {
    // Bearings in degrees, clockwise from the board. A student faces the board, at 0.
    for (let place = 0; place < 8; place++) {
      const towardsCamera = place * 45
      const turnedRightOfCamera = (((0 - towardsCamera) % 360) + 360) % 360
      expect(boardStep(place)).toBe(turnedRightOfCamera / 45)
    }
  })
})

describe('stepsApart', () => {
  it('goes the short way round the ring', () => {
    expect(stepsApart(0, 7)).toBe(1)
    expect(stepsApart(7, 0)).toBe(1)
    expect(stepsApart(1, 5)).toBe(4)
    expect(stepsApart(3, 3)).toBe(0)
  })
})
