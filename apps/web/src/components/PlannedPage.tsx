import type { ReactNode } from 'react'
import { usePageTitle } from '../lib/hooks'

interface Props {
  title: string
  /** For example "Stage 2". */
  stage: string
  summary: string
  children: ReactNode
}

/** A page for a feature that is planned but not built yet. */
export function PlannedPage({ title, stage, summary, children }: Props) {
  usePageTitle(title)
  return (
    <article className="grid gap-x-12 gap-y-10 pt-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:pt-16">
      <div>
        <h1>{title}</h1>
        <p className="mt-6 text-xl">{summary}</p>
      </div>
      <p className="self-end border-l-3 border-ink pl-5 lg:justify-self-end">
        <strong className="block font-display text-4xl leading-none font-extrabold">
          Not built yet
        </strong>
        <span className="mt-2 block">{stage} builds this page.</span>
      </p>
      <div className="grid gap-10 border-t border-line pt-10 lg:col-span-2 lg:grid-cols-2 lg:gap-16">
        {children}
      </div>
    </article>
  )
}

export function Points({ title, points }: { title: string; points: string[] }) {
  return (
    <section>
      <h2>{title}</h2>
      <ul className="mt-5 list-disc space-y-3 pl-5">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </section>
  )
}
