import { useState } from 'react'
import { deleteLesson } from '../../lesson/saved'
import { Button, OTHER, TEXT } from '../Button'
import { TaskStatus, useTask } from '../Task'

/** Asks first. */
export function DeleteLesson({
  id,
  title,
  onSignedOut,
  onDeleted,
}: {
  id: string
  title: string
  onSignedOut: () => void
  onDeleted: () => void
}) {
  const [asking, setAsking] = useState(false)
  const task = useTask({ onSignedOut })
  if (!asking)
    return (
      <button
        type="button"
        className={TEXT}
        aria-label={`Delete ${title}`}
        onClick={() => {
          setAsking(true)
        }}
      >
        Delete
      </button>
    )
  return (
    <div role="group" aria-label={`Delete ${title}?`} className="border-l-3 border-ink pl-5">
      <p className="mb-3">
        <strong>Delete this lesson?</strong> It can’t be undone.
      </p>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button
          look={OTHER}
          disabled={task.busy}
          onClick={() => {
            void task
              .run((onWaking) => deleteLesson(id, onWaking))
              .then((worked) => {
                if (worked) onDeleted()
              })
          }}
        >
          Yes, delete it
        </Button>
        <Button
          look={TEXT}
          disabled={task.busy}
          onClick={() => {
            setAsking(false)
          }}
        >
          Keep it
        </Button>
      </div>
      <TaskStatus task={task} />
    </div>
  )
}
