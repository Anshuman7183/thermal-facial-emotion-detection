/** What the page and the worker say to each other. */
import type { Area, ClassSize } from './boxes'
import type { Reading } from './counting'
import type { Runner } from './files'

export type EngineProblem = 'download' | 'memory' | 'unsupported' | 'stopped'

export interface EngineInfo {
  runner: Runner
  threads: number
}

export interface ReadOptions {
  size: ClassSize
  /** The ring step that means "facing the board". */
  board: number
  /** Only heads inside this area count. */
  area: Area | null
}

export type ToWorker =
  { type: 'load'; runner?: Runner } | ({ type: 'read'; frame: ImageBitmap } & ReadOptions)

export type FromWorker =
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'ready'; info: EngineInfo }
  | { type: 'reading'; reading: Reading }
  | { type: 'problem'; problem: EngineProblem }
