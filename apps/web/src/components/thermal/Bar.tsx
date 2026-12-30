export const percent = (share: number) => `${(share * 100).toFixed(0)}%`

/** A bar from 0 to 100%. The number is always written beside it, so the bar is only for the eye. */
export function Bar({ share, guess }: { share: number; guess?: number }) {
  return (
    <span aria-hidden="true" className="relative block h-4 border-l border-line">
      <span
        className="absolute inset-y-0 left-0 rounded-r-sm bg-front"
        style={{ width: percent(share) }}
      />
      {guess !== undefined && (
        <span className="absolute -inset-y-1 w-0.5 bg-ink" style={{ left: percent(guess) }} />
      )}
    </span>
  )
}
