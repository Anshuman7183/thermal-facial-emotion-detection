/** What the thermal page and its worker say to each other. */
import type { EngineProblem } from '../engine/problems'
import type { Box, Style } from './prepare'

export interface Picture {
  width: number
  height: number
  rgba: Uint8ClampedArray
}

export interface Question extends Picture {
  style: Style
  box: Box
}

export interface Answer {
  /** What the model saw: SIZE by SIZE grey pixels. */
  square: Uint8Array
  /** One score for each emotion, in the order of results.json. They add up to 1. */
  scores: number[]
}

export type FromReader =
  | { type: 'progress'; loaded: number; total: number }
  | ({ type: 'answer' } & Answer)
  | { type: 'problem'; problem: EngineProblem }
