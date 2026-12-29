import { headsIn, type Group, type Totals } from '../../engine/counting'

/** The order never changes, in the bar, the chart and the table. */
export const GROUPS: { group: Group; name: string; meaning: string; fill: string }[] = [
  {
    group: 'front',
    name: 'Facing the front',
    meaning: 'The head points at the board, or up to about 45 degrees to one side.',
    fill: 'bg-front',
  },
  {
    group: 'away',
    name: 'Turned away',
    meaning: 'The head points somewhere else.',
    fill: 'bg-away',
  },
  {
    group: 'unsure',
    name: 'Can’t tell',
    meaning: 'The head is too small, hidden or unclear.',
    fill: 'fill-unsure',
  },
]

/** The last frame: how many heads, and the three groups as numbers and a bar. */
export function Now({ totals }: { totals: Totals | null }) {
  const heads = totals ? headsIn(totals) : null
  return (
    <div>
      <p className="flex items-end gap-4">
        <span
          data-testid="heads"
          className="min-w-[1.1ch] font-display text-[clamp(5rem,4rem+4vw,8rem)] leading-[0.75] font-black tabular-nums"
        >
          {heads ?? '–'}
        </span>
        <span className="leading-tight">
          {heads === 1 ? 'head' : 'heads'} counted
          <br />
          in the last frame
        </span>
      </p>

      <div aria-hidden="true" className="mt-7 flex h-6 gap-0.5 bg-ground">
        {totals && heads ? (
          GROUPS.map(({ group, fill }) =>
            totals[group] > 0 ? (
              <span
                key={group}
                className={fill}
                style={{ flexGrow: totals[group], flexBasis: 0 }}
              />
            ) : null,
          )
        ) : (
          <span className="grow border-2 border-line" />
        )}
      </div>

      <dl className="mt-5 space-y-4">
        {GROUPS.map(({ group, name, meaning, fill }) => (
          <div key={group} className="grid grid-cols-[3.2ch_1fr] items-baseline gap-x-3">
            <dt className="col-start-2 flex items-center gap-2 font-bold">
              <span aria-hidden="true" className={`size-4 shrink-0 ${fill}`} />
              {name}
            </dt>
            <dd
              data-testid={group}
              className="col-start-1 row-start-1 text-right font-display text-4xl leading-none font-extrabold tabular-nums"
            >
              {totals?.[group] ?? '–'}
            </dd>
            <dd className="col-start-2 text-[0.95rem] leading-snug">{meaning}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
