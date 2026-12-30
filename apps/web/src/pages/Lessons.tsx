import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { SignIn } from '../components/account/SignIn'
import { YourAccount } from '../components/account/YourAccount'
import { Button, OTHER } from '../components/Button'
import { DeleteLesson } from '../components/lesson/DeleteLesson'
import { TaskStatus, useTask } from '../components/Task'
import { useCurrentLesson } from '../lesson/current'
import { dateAndTime, lengthInWords, SOURCE_NAME, type LessonHead } from '../lesson/lesson'
import { listLessons } from '../lesson/saved'
import { whoIsSignedIn } from '../lib/account'
import { usePageTitle } from '../lib/hooks'

export function Lessons() {
  usePageTitle('Lessons')
  const unsaved = useCurrentLesson()
  const task = useTask({ startsBusy: true })
  /** Undefined until the API has answered. */
  const [username, setUsername] = useState<string | null | undefined>(undefined)
  const [lessons, setLessons] = useState<LessonHead[]>([])

  const { run } = task
  const load = useCallback(
    () =>
      run(async (onWaking) => {
        const name = await whoIsSignedIn(onWaking)
        setLessons(name === null ? [] : await listLessons(onWaking))
        setUsername(name)
      }),
    [run],
  )
  useEffect(() => {
    void load()
  }, [load])

  function forget() {
    setUsername(null)
    setLessons([])
  }

  return (
    <article className="pt-10 lg:pt-16">
      <h1>Lessons</h1>
      <p className="mt-6 text-xl">
        Save the totals of a lesson and open them again later. You can see a report without an
        account: <Link to="/lessons/example">open the example lesson</Link>.
      </p>
      {unsaved && (
        <p className="mt-6 border-l-3 border-ink pl-5">
          <strong>The lesson you just counted isn’t saved.</strong>{' '}
          <Link to="/lessons/new">Open it</Link>
        </p>
      )}

      <div className="mt-12 grid gap-x-16 gap-y-14 border-t border-line pt-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div>
          {username === undefined ? (
            <>
              <h2>Your lessons</h2>
              <TaskStatus task={task} doing="Asking the API who is signed in." />
              {task.problem && (
                <div className="mt-6">
                  <Button look={OTHER} onClick={() => void load()}>
                    Try again
                  </Button>
                </div>
              )}
            </>
          ) : username === null ? (
            <SignIn onDone={() => void load()} />
          ) : (
            <List
              lessons={lessons}
              onSignedOut={forget}
              onDeleted={(id) => {
                setLessons(lessons.filter((lesson) => lesson.id !== id))
              }}
            />
          )}
        </div>
        <WhatIsSaved />
      </div>

      {username && <YourAccount username={username} onSignedOut={forget} />}
    </article>
  )
}

function List({
  lessons,
  onSignedOut,
  onDeleted,
}: {
  lessons: LessonHead[]
  onSignedOut: () => void
  onDeleted: (id: string) => void
}) {
  return (
    <section aria-labelledby="saved">
      <h2 id="saved">Your lessons</h2>
      {lessons.length === 0 ? (
        <p className="mt-6">
          Nothing saved yet. <Link to="/class-view">Count a lesson</Link>, then press “See the
          lesson”.
        </p>
      ) : (
        <ul className="mt-6 border-b border-line">
          {lessons.map((lesson) => (
            <li key={lesson.id} className="max-w-none border-t border-line py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
                <div className="min-w-0">
                  <Link
                    to={`/lessons/${lesson.id}`}
                    className="font-display text-2xl leading-tight font-bold break-words"
                  >
                    {lesson.title}
                  </Link>
                  <p className="text-[0.95rem]">
                    {dateAndTime(lesson.startedAt)}. {SOURCE_NAME[lesson.source]},{' '}
                    {lengthInWords(lesson.seconds)}.
                  </p>
                </div>
                <DeleteLesson
                  id={lesson.id}
                  title={lesson.title}
                  onSignedOut={onSignedOut}
                  onDeleted={() => {
                    onDeleted(lesson.id)
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Points({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-3xl">{title}</h2>
      <ul className="mt-4 list-disc space-y-2 pl-5">{children}</ul>
    </section>
  )
}

function WhatIsSaved() {
  return (
    <div className="space-y-10">
      <Points title="What is saved">
        <li>
          The name of the lesson, your note, its start time, its length and where it came from.
        </li>
        <li>
          For each minute: how many frames were read, and the class totals of heads found, facing
          the front, turned away and can’t tell.
        </li>
        <li>
          Your username, and scrambled forms of your password, recovery code and sign-in. The real
          ones can’t be read from them.
        </li>
        <li>
          Against password guessing: a counter with a scrambled form of your internet address. It
          stops counting after a day at most.
        </li>
      </Points>
      <p className="border-l-3 border-line pl-5">
        No other account can open your lessons. The owner of this site could read them in the
        database, so keep private things out of a note.
      </p>
      <Points title="What is never saved">
        <li>No video, pictures or face measurements. They never leave your browser.</li>
        <li>Nothing about one student: no names, labels or scores.</li>
        <li>No email address. A cookie keeps you signed in, and there is no tracking.</li>
      </Points>
      <Points title="How to delete it">
        <li>Press “Delete” next to a lesson.</li>
        <li>Or delete the account, further down when you are signed in, with everything in it.</li>
        <li>
          Deleted data can stay in the database’s own backup for up to 6 hours. After that it is
          gone.
        </li>
      </Points>
    </div>
  )
}
