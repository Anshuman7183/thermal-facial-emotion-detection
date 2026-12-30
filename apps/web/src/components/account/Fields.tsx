import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { LONGEST_PASSWORD, SHORTEST_PASSWORD } from '../../lib/account'

export const BOX =
  'block w-full max-w-md border-2 border-ink bg-ground px-3 py-2 text-ink placeholder:text-line'

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  hint?: ReactNode
}

export function Field({ label, hint, ...input }: FieldProps) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-bold">
        {label}
      </label>
      <input
        id={id}
        className={BOX}
        required
        aria-describedby={hint ? `${id}-hint` : undefined}
        {...input}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-[0.95rem]">
          {hint}
        </p>
      )}
    </div>
  )
}

export function PasswordField({ isNew, ...field }: FieldProps & { isNew: boolean }) {
  return (
    <Field
      type="password"
      autoComplete={isNew ? 'new-password' : 'current-password'}
      minLength={isNew ? SHORTEST_PASSWORD : undefined}
      maxLength={LONGEST_PASSWORD}
      hint={isNew ? '12 to 128 characters. Four or more random words are easy to keep.' : undefined}
      {...field}
    />
  )
}

/** Reads a text field of a form that was just sent. */
export function textIn(form: HTMLFormElement, name: string): string {
  const value = new FormData(form).get(name)
  return typeof value === 'string' ? value : ''
}
