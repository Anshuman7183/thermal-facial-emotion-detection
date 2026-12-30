/** The report of one lesson: the one just counted, a saved one, or the example. */
import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { SignIn } from '../components/account/SignIn'
import { Button, MAIN } from '../components/Button'
import { DeleteLesson } from '../components/lesson/DeleteLesson'
import { Report } from '../components/lesson/Report'
import { TaskStatus, useTask } from '../components/Task'
import { setCurrentLesson, useCurrentLesson } from '../lesson/current'
import { EXAMPLE } from '../lesson/example'
import { MOST_MINUTES, type Lesson } from '../lesson/lesson'
import { changeLesson, openLesson, saveLesson } from '../lesson/saved'
import { whoIsSignedIn } from '../lib/account'
import { ApiProblem } from '../lib/api'
import { usePageTitle } from '../lib/hooks'

export function ExampleLesson() {
  const [lesson, setLesson] = useState(EXAMPLE)
  return (
    <Report
      lesson={lesson}
      isSample
      status={
        <p className="mt-4 print:hidden">
          To see your own, <Link to="/class-view">count a video or a sample clip</Link>.
        </p>
      }
      onChange={(change) => {
        setLesson({ ...lesson, ...change })
      }}
    />
  )
}

export function NewLesson() {
  const lesson = useCurrentLesson()
  return lesson ? <Unsaved lesson={lesson} /> : <NoLesson />
}

function NoLesson() {
  usePageTitle('No lesson')
  return (
    <article className="pt-10 lg:pt-16">
      <h1>There is no lesson here yet</h1>
      <p className="mt-6 text-xl">
        A lesson that isn’t saved is gone after a reload.{' '}
        <Link to="/class-view">Count a lesson</Link>, or{' '}
        <Link to="/lessons/example">look at the example</Link>.
      </p>
    </article>
  )
}

const TOO_LONG = `A saved lesson can have at most ${String(MOST_MINUTES)} minutes, and this one is longer. You can still download or print it.`

function Unsaved({ lesson }: { lesson: Lesson }) {
  const navigate = useNavigate()
  const task = useTask()
  const [needsSignIn, setNeedsSignIn] = useState(false)
  const tooLong = lesson.minutes.some(({ minute }) => minute >= MOST_MINUTES)

  async function save() {
    const done = await task.run(async (onWaking) => {
      if ((await whoIsSignedIn(onWaking)) === null) return 'needs-sign-in'
      await saveLesson(lesson, onWaking)
      return 'saved'
    })
    setNeedsSignIn(done?.result === 'needs-sign-in')
    if (done?.result !== 'saved') return
    void navigate(`/lessons/${lesson.id}`, { replace: true, state: { justSaved: true } })
    setCurrentLesson(null)
  }

  return (
    <>
      <Report
        lesson={lesson}
        status={
          <p className="mt-4 print:hidden">
            <strong>This lesson isn’t saved.</strong> It is gone when you close or reload this page.{' '}
            <a href="#keep">Save, download or print it</a>
          </p>
        }
        onChange={(change) => {
          setCurrentLesson({ ...lesson, ...change })
        }}
      >
        {!tooLong && (
          <Button
            look={MAIN}
            disabled={task.busy || needsSignIn || lesson.title.trim() === ''}
            onClick={() => {
              void save()
            }}
          >
            Save the lesson
          </Button>
        )}
      </Report>
      {tooLong && <p className="mt-5 print:hidden">{TOO_LONG}</p>}
      <TaskStatus task={task} doing="Saving." />
      {needsSignIn && (
        <div className="mt-10 border-t border-line pt-10 print:hidden">
          <p className="mb-6 border-l-3 border-ink pl-5">
            <strong>Sign in to save.</strong> The lesson stays here, and is saved right after.
          </p>
          <SignIn
            onDone={() => {
              setNeedsSignIn(false)
              void save()
            }}
          />
        </div>
      )}
    </>
  )
}

export function SavedLesson() {
  const { id = '' } = useParams()
  return <Saved key={id} id={id} />
}

function Saved({ id }: { id: string }) {
  const navigate = useNavigate()
  const { state } = useLocation() as { state: { justSaved?: boolean } | null }
  const [lesson, setLesson] = useState<Lesson | null>(null)
  const [says, setSays] = useState(state?.justSaved ? 'Saved.' : '')
  const [needsSignIn, setNeedsSignIn] = useState(false)
  const opening = useTask(true)
  const saving = useTask()
  usePageTitle('Lesson')

  const { run } = opening
  const open = useCallback(
    () =>
      run(async (onWaking) => {
        const isSignedIn = (await whoIsSignedIn(onWaking)) !== null
        setNeedsSignIn(!isSignedIn)
        if (isSignedIn) setLesson(await openLesson(id, onWaking))
      }),
    [id, run],
  )
  useEffect(() => {
    void open()
  }, [open])

  async function save(changed: Lesson) {
    let isSignedOut = false
    const worked = await saving.run(async (onWaking) => {
      try {
        await changeLesson(changed, onWaking)
      } catch (error) {
        isSignedOut = error instanceof ApiProblem && error.status === 401
        throw error
      }
    })
    setNeedsSignIn(isSignedOut)
    if (worked) setSays('Saved.')
  }

  if (!lesson)
    return (
      <article className="pt-10 lg:pt-16">
        <h1>Lesson</h1>
        <TaskStatus task={opening} doing="Opening the lesson." />
        {opening.problem && (
          <p className="mt-6">
            <Link to="/lessons">Go to all lessons</Link>
          </p>
        )}
        {needsSignIn && (
          <div className="mt-10">
            <SignIn onDone={() => void open()} />
          </div>
        )}
      </article>
    )

  return (
    <>
      <Report
        lesson={lesson}
        status={
          <p className="mt-4 print:hidden">
            <Link to="/lessons">All lessons</Link>
          </p>
        }
        onChange={(change) => {
          setLesson({ ...lesson, ...change })
          setSays('')
        }}
      >
        <Button
          look={MAIN}
          disabled={saving.busy || lesson.title.trim() === ''}
          onClick={() => {
            void save(lesson)
          }}
        >
          Save the changes
        </Button>
      </Report>
      <div className="mt-5 space-y-6 print:hidden">
        <p role="status" className="font-bold">
          {says}
        </p>
        <TaskStatus task={saving} doing="Saving." />
        {needsSignIn && (
          <SignIn
            onDone={() => {
              setNeedsSignIn(false)
              void save(lesson)
            }}
          />
        )}
        <DeleteLesson
          id={id}
          title={lesson.title}
          onDeleted={() => {
            void navigate('/lessons', { replace: true })
          }}
        />
      </div>
    </>
  )
}
