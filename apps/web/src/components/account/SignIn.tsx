import { useState, type SubmitEvent } from 'react'
import { recover, signIn, signUp } from '../../lib/account'
import { Button, MAIN, TEXT } from '../Button'
import { TaskStatus, useTask } from '../Task'
import { Field, PasswordField, textIn } from './Fields'
import { RecoveryCode } from './RecoveryCode'

type Mode = 'sign-in' | 'sign-up' | 'recover'

const TITLE: Record<Mode, string> = {
  'sign-in': 'Sign in',
  'sign-up': 'Create an account',
  recover: 'Set a new password',
}

/** Sign in, create an account, or get back in with the recovery code. */
export function SignIn({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<Mode>('sign-in')
  const [code, setCode] = useState<string | null>(null)
  const task = useTask()

  if (code) return <RecoveryCode code={code} onDone={onDone} />

  async function send(form: HTMLFormElement) {
    const username = textIn(form, 'username')
    const password = textIn(form, 'password')
    const done = await task.run(async (onWaking) => {
      if (mode === 'sign-up') return signUp(username, password, onWaking)
      if (mode === 'recover') return recover(username, textIn(form, 'code'), password, onWaking)
      await signIn(username, password, onWaking)
      return null
    })
    if (!done) return
    if (done.result) setCode(done.result)
    else onDone()
  }

  const isNew = mode !== 'sign-in'
  return (
    <section aria-labelledby="sign-in">
      <h2 id="sign-in">{TITLE[mode]}</h2>
      <form
        key={mode}
        className="mt-6 space-y-5"
        onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
          event.preventDefault()
          void send(event.currentTarget)
        }}
      >
        <Field
          label="Username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          minLength={3}
          maxLength={30}
          pattern="[A-Za-z0-9._\-]+"
          title="Letters without accents, numbers, dots, dashes and underscores"
          hint={
            mode === 'sign-up'
              ? '3 to 30 letters, numbers, dots or dashes. Please don’t use your real name or email address.'
              : undefined
          }
        />
        {mode === 'recover' && (
          <Field label="Recovery code" name="code" autoComplete="off" spellCheck={false} />
        )}
        <PasswordField
          label={mode === 'recover' ? 'New password' : 'Password'}
          name="password"
          isNew={isNew}
        />
        {mode === 'sign-up' && (
          <p>
            You get a recovery code next. There is no email, so{' '}
            <strong>without the password and that code, the account is lost.</strong>
          </p>
        )}
        <Button look={MAIN} disabled={task.busy}>
          {TITLE[mode]}
        </Button>
        <TaskStatus task={task} />
      </form>
      <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
        {(Object.keys(TITLE) as Mode[])
          .filter((other) => other !== mode)
          .map((other) => (
            <Button
              key={other}
              look={TEXT}
              disabled={task.busy}
              onClick={() => {
                setMode(other)
              }}
            >
              {other === 'recover' ? 'I forgot my password' : TITLE[other]}
            </Button>
          ))}
      </p>
    </section>
  )
}
