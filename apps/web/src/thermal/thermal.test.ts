import { describe, expect, it } from 'vitest'
import original from '../../../../training/thermal-emotion/model/results.json'
import results from './results.json'
import { boxBetween, firstBox, mostLikely, moveEdge, SMALLEST_BOX } from './thermal'

const camera = { width: 240, height: 320 }

it('shows the results that the training wrote', () => {
  expect(results).toEqual(original)
})

describe('naming an emotion', () => {
  it('names the highest score', () => {
    expect(mostLikely([0.1, 0.7, 0.1, 0.05, 0.05])).toBe('happy')
    expect(mostLikely([0, 0, 0, 0, 1])).toBe('surprise')
  })

  it('is not sure under the limit', () => {
    const { limit } = results.not_sure
    const rest = (1 - limit) / 4
    expect(mostLikely([limit, rest, rest, rest, rest])).toBe('natural')
    expect(mostLikely([limit - 0.01, rest, rest, rest, rest])).toBeNull()
  })
})

describe('the head box', () => {
  it('begins inside the part without print', () => {
    expect(firstBox(camera)).toEqual({ left: 38, top: 73, right: 152, bottom: 293 })
  })

  it('can be drawn from any corner, and stays off the print', () => {
    const box = { left: 20, top: 46, right: 190, bottom: 200 }
    expect(boxBetween({ x: 20, y: 10 }, { x: 230, y: 200 }, camera)).toEqual(box)
    expect(boxBetween({ x: 230, y: 200 }, { x: 20, y: 10 }, camera)).toEqual(box)
  })

  it('does not change after a tap', () => {
    expect(boxBetween({ x: 50, y: 100 }, { x: 52, y: 101 }, camera)).toBeNull()
  })

  it('keeps each edge on its own side', () => {
    const box = { left: 20, top: 60, right: 100, bottom: 200 }
    expect(moveEdge(box, 'left', 180).left).toBe(100 - SMALLEST_BOX)
    expect(moveEdge(box, 'right', 0).right).toBe(20 + SMALLEST_BOX)
    expect(moveEdge(box, 'top', 90).top).toBe(90)
    expect(moveEdge(box, 'bottom', 0).bottom).toBe(60 + SMALLEST_BOX)
  })
})
