import type { ReactNode } from 'react'

export const MAIN =
  'cursor-pointer border-2 border-ink bg-ink px-5 py-2.5 font-bold text-ground hover:bg-ground hover:text-ink disabled:cursor-default disabled:opacity-60'
export const OTHER =
  'cursor-pointer border-2 border-ink px-5 py-2.5 font-bold hover:bg-ink hover:text-ground disabled:cursor-default disabled:opacity-60'
export const TEXT = 'cursor-pointer underline underline-offset-4 hover:decoration-3'

interface Props {
  look: string
  /** Without one, the button sends the form that it is in. */
  onClick?: () => void
  disabled?: boolean
  children: ReactNode
}

export function Button({ look, onClick, disabled, children }: Props) {
  return (
    <button
      type={onClick ? 'button' : 'submit'}
      className={look}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  )
}
