import { useState, type ReactNode, type SubmitEvent } from 'react'
import { changePassword, deleteAccount, signOut } from '../../lib/account'
import { Button, OTHER } from '../Button'
import { TaskStatus, useTask, type Task } from '../Task'
import { PasswordField, textIn } from './Fields'
import { RecoveryCode } from './RecoveryCode'

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="border-t border-line py-4">
      <summary className="cursor-pointer py-1 font-bold">{title}</summary>
      <div className="mt-4 space-y-5">{children}</div>
    </details>
  )
}

interface FormProps {
  task: Task
  onSend: (form: HTMLFormElement) => Promise<void>
  children: ReactNode
}

function Form({ task, onSend, children }: FormProps) {
  return (
    <form
      className="space-y-5"
      onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault()
        void onSend(event.currentTarget)
      }}
    >
      {children}
      <TaskStatus task={task} />
    </form>
  )
}

/** Sign out, change the password, or delete the account. */
export function YourAccount({
  username,
  onSignedOut,
}: {
  username: string
  onSignedOut: () => void
}) {
  const [code, setCode] = useState<string | null>(null)
  const leaving = useTask()
  const changing = useTask({ onSignedOut })
  const deleting = useTask({ onSignedOut })

  return (
    <section aria-labelledby="account" className="mt-16 border-t border-line pt-10">
      <h2 id="account">Your account</h2>
      <p className="mt-4 mb-5">
        You are signed in as <strong>{username}</strong>. A sign-in ends after 7 days.
      </p>
      <Button
        look={OTHER}
        disabled={leaving.busy}
        onClick={() => {
          void leaving
            .run((onWaking) => signOut(onWaking))
            .then((worked) => {
              if (worked) onSignedOut()
            })
        }}
      >
        Sign out
      </Button>
      <TaskStatus task={leaving} />

      {code ? (
        <div className="my-8">
          <p role="status" className="mb-5">
            Your password is changed. Every other browser is signed out.
          </p>
          <RecoveryCode
            code={code}
            onDone={() => {
              setCode(null)
            }}
          />
        </div>
      ) : (
        <div className="mt-8 max-w-2xl border-b border-line">
          <Part title="Change the password">
            <Form
              task={changing}
              onSend={async (form) => {
                await changing.run(async (onWaking) => {
                  const now = textIn(form, 'password')
                  setCode(await changePassword(now, textIn(form, 'new-password'), onWaking))
                })
              }}
            >
              <PasswordField label="Password now" name="password" isNew={false} />
              <PasswordField label="New password" name="new-password" isNew />
              <p>You also get a new recovery code. The old one stops working.</p>
              <Button look={OTHER} disabled={changing.busy}>
                Change the password
              </Button>
            </Form>
          </Part>
          <Part title="Delete the account">
            <Form
              task={deleting}
              onSend={async (form) => {
                const worked = await deleting.run((onWaking) =>
                  deleteAccount(textIn(form, 'password'), onWaking),
                )
                if (worked) onSignedOut()
              }}
            >
              <p>
                This deletes the account and <strong>all its lessons</strong> at once. It can’t be
                undone.
              </p>
              <PasswordField label="Password" name="password" isNew={false} />
              <Button look={OTHER} disabled={deleting.busy}>
                Delete the account and all lessons
              </Button>
            </Form>
          </Part>
        </div>
      )}
    </section>
  )
}
