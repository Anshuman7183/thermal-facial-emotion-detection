import { useState } from 'react'
import { headsIn } from '../../engine/counting'
import { average, type Minute } from '../../engine/minutes'
import { GROUPS } from './Now'

/** A round number at or above the tallest bar: 5, 10, 20, 30 and so on. */
export function topOfScale(tallest: number): number {
  return tallest <= 5 ? 5 : Math.ceil(tallest / 10) * 10
}

/** The average of each group for each minute, as stacked bars and as a table. */
export function MinuteChart({ minutes }: { minutes: Minute[] }) {
  const [picked, setPicked] = useState<number | null>(null)
  const [showTable, setShowTable] = useState(false)

  const bars = minutes.map((m) => ({ minute: m.minute, totals: average(m) }))
  const top = topOfScale(Math.max(0, ...bars.map(({ totals }) => headsIn(totals))))
  const shown = bars.find(({ minute }) => minute === picked) ?? bars.at(-1)
  // Label every minute while there are few, then every fifth or tenth.
  const labelEvery = bars.length <= 12 ? 1 : bars.length <= 60 ? 5 : 10

  return (
    <section className="mt-16 border-t border-line pt-10">
      <h2>Minute by minute</h2>
      <p className="mt-4">
        The average number of heads in each group. It is kept only while this page is open.
      </p>

      {!shown ? (
        <p className="mt-6 border-l-3 border-line pl-5">
          The first bar appears when the first frame has been read.
        </p>
      ) : (
        <>
          <p aria-hidden="true" className="mt-6 flex flex-wrap gap-x-6 gap-y-1">
            <strong>Minute {shown.minute + 1}</strong>
            {GROUPS.map(({ group, name, fill }) => (
              <span key={group} className="flex items-center gap-2">
                <span className={`size-4 ${fill}`} />
                {name} {shown.totals[group].toFixed(1)}
              </span>
            ))}
          </p>

          <div aria-hidden="true" className="mt-5 grid grid-cols-[2.5rem_1fr] gap-x-2">
            <div className="relative h-52 text-right text-sm leading-none tabular-nums">
              <span className="absolute top-0 right-0 -translate-y-1/2">{top}</span>
              <span className="absolute top-1/2 right-0 -translate-y-1/2">{top / 2}</span>
              <span className="absolute right-0 bottom-0 translate-y-1/2">0</span>
            </div>
            <div
              className="relative flex h-52 items-end gap-0.5 border-b border-line bg-[linear-gradient(to_bottom,var(--color-line)_1px,transparent_1px)] bg-[length:100%_50%]"
              onPointerLeave={() => {
                setPicked(null)
              }}
            >
              {bars.map(({ minute, totals }) => (
                <div
                  key={minute}
                  data-testid="minute-bar"
                  className="flex h-full max-w-8 grow flex-col-reverse gap-0.5 hover:outline-2 hover:outline-ink"
                  onPointerEnter={() => {
                    setPicked(minute)
                  }}
                >
                  {GROUPS.map(({ group, fill }) =>
                    totals[group] > 0 ? (
                      <span
                        key={group}
                        className={`block w-full ${fill}`}
                        style={{ height: `${String((totals[group] / top) * 100)}%` }}
                      />
                    ) : null,
                  )}
                </div>
              ))}
            </div>
            <div className="col-start-2 mt-1 flex gap-0.5 text-center text-sm tabular-nums">
              {bars.map(({ minute }) => (
                <span key={minute} className="w-0 max-w-8 grow overflow-visible whitespace-nowrap">
                  {(minute + 1) % labelEvery === 0 || labelEvery === 1 ? minute + 1 : ''}
                </span>
              ))}
            </div>
            <span className="col-start-2 text-sm">Minute</span>
          </div>

          <button
            type="button"
            className="mt-4 underline underline-offset-4"
            aria-pressed={showTable}
            onClick={() => {
              setShowTable(!showTable)
            }}
          >
            Show the numbers as a table
          </button>
          {/* Screen readers always get the table. */}
          <div className={showTable ? 'mt-4 overflow-x-auto' : 'sr-only'}>
            <table className="text-left tabular-nums">
              <caption className="sr-only">Average number of heads for each minute</caption>
              <thead>
                <tr className="border-b border-line">
                  <th scope="col" className="py-1 pr-6">
                    Minute
                  </th>
                  {GROUPS.map(({ group, name }) => (
                    <th key={group} scope="col" className="py-1 pr-6">
                      {name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bars.map(({ minute, totals }) => (
                  <tr key={minute}>
                    <th scope="row" className="py-1 pr-6">
                      {minute + 1}
                    </th>
                    {GROUPS.map(({ group }) => (
                      <td key={group} className="py-1 pr-6">
                        {totals[group].toFixed(1)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
