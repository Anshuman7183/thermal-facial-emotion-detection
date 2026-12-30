import { Button, MAIN } from '../Button'

/** Shows a new recovery code, one time. */
export function RecoveryCode({ code, onDone }: { code: string; onDone: () => void }) {
  return (
    <section aria-labelledby="recovery" className="max-w-2xl border-2 border-ink p-5 sm:p-7">
      <h2 id="recovery">Keep this recovery code</h2>
      <p className="mt-4">
        It is the only way back in when you forget your password. It is shown once, here and now.
      </p>
      <p
        data-testid="recovery-code"
        className="my-5 max-w-none font-display text-[clamp(1.6rem,1rem+3vw,2.6rem)] leading-tight font-extrabold break-words select-all"
      >
        {code}
      </p>
      <p>
        Write it down, or keep it in a password manager.{' '}
        <strong>Without the password and this code, the account and its lessons are lost.</strong>{' '}
        Nobody can open it again, because we don’t know your email address or your password.
      </p>
      <div className="mt-6">
        <Button look={MAIN} onClick={onDone}>
          I have kept the code
        </Button>
      </div>
    </section>
  )
}
