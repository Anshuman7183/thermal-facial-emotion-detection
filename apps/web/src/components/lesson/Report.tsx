import { useMemo, type ReactNode } from 'react'
import { downloadCsv } from '../../lesson/csv'
import {
  dateAndTime,
  lengthInWords,
  LONGEST_NOTE,
  LONGEST_TITLE,
  SOURCE_NAME,
  type Lesson,
} from '../../lesson/lesson'
import { minutesToLookAt, summarise, type MinuteToLookAt } from '../../lesson/summary'
import { usePageTitle } from '../../lib/hooks'
import { BOX, Field } from '../account/Fields'
import { Button, OTHER } from '../Button'
import { MinuteChart } from '../class/MinuteChart'
import { GROUPS } from '../class/Now'
import { RESULTS } from '../HandCheck'

interface Props {
  lesson: Lesson
  isSample?: boolean
  /** For example "This lesson is not saved yet". */
  status?: ReactNode
  onChange: (change: Partial<Pick<Lesson, 'title' | 'note'>>) => void
  /** The buttons for saving. */
  children?: ReactNode
}

/** One lesson as a teacher sees it: class totals only. */
export function Report({ lesson, isSample = false, status, onChange, children }: Props) {
  usePageTitle(lesson.title || 'Lesson')
  const lookAt = useMemo(() => minutesToLookAt(lesson.minutes), [lesson.minutes])

  return (
    <article className="pt-10 lg:pt-16">
      {isSample && (
        <p className="mb-6 inline-block border-2 border-ink px-4 py-1.5 font-display text-2xl font-extrabold">
          Sample data
        </p>
      )}
      <h1 className="break-words">{lesson.title || 'Lesson'}</h1>
      <p className="mt-6 text-xl">
        {isSample
          ? 'Every number on this page is made up, to show what a report looks like.'
          : `${SOURCE_NAME[lesson.source]}, counted on ${dateAndTime(lesson.startedAt)}.`}
      </p>
      {status}

      <Facts lesson={lesson} />
      <p className="mt-8 border-l-3 border-line pl-5">
        <strong>Read this with care:</strong> turned heads are often counted as facing the front.{' '}
        <a href={RESULTS} className="whitespace-nowrap">
          How we tested it
        </a>
      </p>

      <MinuteChart minutes={lesson.minutes} marked={lookAt.map(({ minute }) => minute)} isReport />
      <LookAt minutes={lookAt} />

      <section aria-labelledby="keep" className="mt-16 border-t border-line pt-10">
        <h2 id="keep" className="print:hidden">
          Your note
        </h2>
        {lesson.note && (
          <div className="hidden print:block">
            <h2>Note</h2>
            <p className="mt-3 whitespace-pre-wrap">{lesson.note}</p>
          </div>
        )}
        <div className="mt-6 space-y-5 print:hidden">
          {!isSample && (
            <Field
              label="Name of the lesson"
              value={lesson.title}
              maxLength={LONGEST_TITLE}
              onChange={(event) => {
                onChange({ title: event.target.value })
              }}
            />
          )}
          <div>
            <label htmlFor="note" className="mb-1.5 block font-bold">
              A short note for yourself
            </label>
            <textarea
              id="note"
              rows={4}
              className={`${BOX} max-w-2xl`}
              value={lesson.note}
              maxLength={LONGEST_NOTE}
              aria-describedby="note-hint"
              onChange={(event) => {
                onChange({ note: event.target.value })
              }}
            />
            <p id="note-hint" className="mt-1.5 text-[0.95rem]">
              <strong>Please don’t write the names of students.</strong> Up to 2,000 characters.
            </p>
          </div>
          <div className="flex flex-wrap items-start gap-4">
            {children}
            <Button
              look={OTHER}
              onClick={() => {
                downloadCsv(lesson, isSample)
              }}
            >
              Download as CSV
            </Button>
            <Button
              look={OTHER}
              onClick={() => {
                window.print()
              }}
            >
              Print
            </Button>
          </div>
        </div>
      </section>
    </article>
  )
}

function Facts({ lesson }: { lesson: Lesson }) {
  const { heads, shares } = summarise(lesson.minutes)
  return (
    <section
      aria-label="The lesson in short"
      className="mt-12 grid gap-x-12 gap-y-10 border-t border-line pt-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
    >
      <dl className="flex flex-wrap gap-x-12 gap-y-8">
        {[
          ['Heads found, on average', heads.toFixed(1), 'average-heads'],
          ['Length of the lesson', lengthInWords(lesson.seconds), 'length'],
        ].map(([name, value, id]) => (
          <div key={id} className="flex flex-col-reverse justify-end gap-2">
            <dt>{name}</dt>
            <dd
              data-testid={id}
              className="font-display text-[clamp(2.75rem,2rem+2.5vw,4.5rem)] leading-[0.85] font-black tabular-nums"
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <div>
        <div aria-hidden="true" className="flex h-8 gap-0.5">
          {GROUPS.map(({ group, fill }) =>
            shares[group] > 0 ? (
              <span key={group} className={fill} style={{ flex: `${String(shares[group])} 0 0` }} />
            ) : null,
          )}
        </div>
        <dl className="mt-5 flex flex-wrap gap-x-10 gap-y-5">
          {GROUPS.map(({ group, name, fill }) => (
            <div key={group} className="flex flex-col-reverse gap-1">
              <dt className="flex items-center gap-2">
                <span aria-hidden="true" className={`size-4 shrink-0 ${fill}`} />
                {name}
              </dt>
              <dd
                data-testid={`share-${group}`}
                className="font-display text-5xl leading-none font-extrabold tabular-nums"
              >
                {shares[group]}%
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-[0.95rem]">The share of all heads in the whole lesson.</p>
      </div>
    </section>
  )
}

/** Shows nothing when the lesson was short or no minute stands out. */
function LookAt({ minutes }: { minutes: MinuteToLookAt[] }) {
  if (minutes.length === 0) return null
  return (
    <section aria-labelledby="look-at" className="mt-16 border-t border-line pt-10">
      <h2 id="look-at">Minutes to look at</h2>
      <p className="mt-4">
        In these minutes, the share facing the front was furthest below the average of this lesson.
        The numbers can’t say why.
      </p>
      <ul className="mt-8 grid gap-x-12 gap-y-8 sm:grid-cols-3">
        {minutes.map(({ minute, share, average }) => (
          <li key={minute} className="border-l-3 border-ink pl-5">
            <strong className="block font-display text-3xl leading-none font-extrabold">
              Look at minute {minute + 1}
            </strong>
            <span className="mt-2 block">
              {share}% facing the front. The average is {average}%.
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
