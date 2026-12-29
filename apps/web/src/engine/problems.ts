/** What can go wrong in the worker, in words the page can explain. */
export type EngineProblem = 'download' | 'memory' | 'unsupported' | 'stopped'

/** A file did not arrive, or not all of it. */
export class DownloadError extends Error {}

export function problemOf(error: unknown, otherwise: EngineProblem): EngineProblem {
  if (error instanceof DownloadError) return 'download'
  if (error instanceof RangeError || /memory|alloc/i.test(String(error))) return 'memory'
  return otherwise
}
