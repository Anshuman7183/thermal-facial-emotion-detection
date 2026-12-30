import { useStatus } from '../lib/hooks'
import { STATUS_TEXT } from '../lib/status'

export function StatusLine() {
  const status = useStatus()
  return (
    <p role="status" className="flex items-baseline gap-2">
      <span
        aria-hidden="true"
        className={`size-2.5 shrink-0 rounded-full border-2 border-ink ${status === 'awake' ? 'bg-ink' : ''}`}
      />
      {STATUS_TEXT[status]}
    </p>
  )
}
