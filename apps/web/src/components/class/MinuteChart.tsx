import { useState, type PointerEvent } from 'react'
import { headsIn } from '../../engine/counting'
import { average, type Minute } from '../../engine/minutes'
import { GROUPS } from './Now'

/** A round number at or above the tallest bar: 5, 10, 20, 30 and so on. */
export function topOfScale(tallest: number): number {
  return tallest <= 5 ? 5 : Math.ceil(tallest / 10) * 10
}

interface Props {
  minutes: Minute[]
  /** Minutes that get a small mark above their bar. */
  marked?: number[]
  /** The report shows a finished lesson, bigger. The class view shows the lesson as it goes. */
  isReport?: boolean
}

/** The bar under the finger or the mouse, or the nearest one to its left. */
function barAt(event: PointerEvent<HTMLElement>): number {
  const bars = [...event.currentTarget.children]
  const next = bars.findIndex((bar) => bar.getBoundingClientRect().left > event.clientX)
  return next === -1 ? bars.length - 1 : Math.max(0, next - 1)
}

/** The average of each group for each minute, as stacked bars and as a table. */
export function MinuteChart({ minutes, marked = [], isReport = false }: Props) {
  const [picked, setPicked] = useState<number | null>(null)
  const [showTable, setShowTable] = useState(false)

  const bars = minutes.map((m) => ({ minute: m.minute, totals: average(m) }))
  const top = topOfScale(Math.max(0, ...bars.map(({ totals }) => headsIn(totals))))
  const shown = bars.find(({ minute }) => minute === picked) ?? bars.at(-1)
  // Label every minute while there are few, then every fifth or tenth.
  const labelEvery = bars.length <= 12 ? 1 : bars.length <= 40 ? 5 : bars.length <= 120 ? 10 : 30
  const height = isReport ? 'h-72 lg:h-96 print:h-64' : 'h-52'
  // Many narrow bars need the room of the gaps.
  const gap = bars.length <= 30 ? 'gap-0.5' : 'gap-px lg:gap-0.5'
  const width = isReport ? 'max-w-16' : 'max-w-8'
  const pick = (event: PointerEvent<HTMLElement>) => {
    setPicked(bars[barAt(event)]?.minute ?? null)
  }

  return (
    <section className="mt-16 border-t border-line pt-10">
      <h2>Minute by minute</h2>
      <p className="mt-4">
        The average number of heads in each group.
        {isReport ? (
          <span className="print:hidden"> Touch or point at a bar to read its minute.</span>
        ) : (
          ' Nothing is saved unless you save the lesson.'
        )}
        {marked.length > 0 && ' A ▼ marks a minute to look at.'}
      </p>

      {!shown ? (
        <p className="mt-6 border-l-3 border-line pl-5">
          The first bar appears when the first frame has been read.
        </p>
      ) : (
        <>
          <p aria-hidden="true" className="mt-6 flex flex-wrap gap-x-6 gap-y-1">
            <strong className="print:hidden">Minute {shown.minute + 1}</strong>
            {GROUPS.map(({ group, name, fill }) => (
              <span key={group} className="flex items-center gap-2">
                <span className={`size-4 ${fill}`} />
                {name} <span className="print:hidden">{shown.totals[group].toFixed(1)}</span>
              </span>
            ))}
          </p>

          <div aria-hidden="true" className="mt-5 grid grid-cols-[2.5rem_1fr] gap-x-2">
            <div className={`relative text-right text-sm leading-none tabular-nums ${height}`}>
              <span className="absolute top-0 right-0 -translate-y-1/2">{top}</span>
              <span className="absolute top-1/2 right-0 -translate-y-1/2">{top / 2}</span>
              <span className="absolute right-0 bottom-0 translate-y-1/2">0</span>
            </div>
            <div
              className={`relative flex touch-pan-y items-end border-b border-line bg-[linear-gradient(to_bottom,var(--color-line)_1px,transparent_1px)] bg-[length:100%_50%] ${gap} ${height}`}
              onPointerDown={pick}
              onPointerMove={pick}
              onPointerLeave={() => {
                // While counting, go back to the newest minute.
                if (!isReport) setPicked(null)
              }}
            >
              {bars.map(({ minute, totals }) => (
                <div
                  key={minute}
                  data-testid="minute-bar"
                  className={`flex h-full grow basis-0 flex-col-reverse gap-0.5 ${width} ${minute === picked ? 'outline-2 outline-ink' : ''}`}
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
                  {marked.includes(minute) && (
                    <span className="-mb-0.5 flex h-0 items-end justify-center text-xs leading-none">
                      <span className="pb-0.5">▼</span>
                    </span>
                  )}
                </div>
              ))}
            </div>
            <div className={`col-start-2 mt-1 flex text-center text-sm tabular-nums ${gap}`}>
              {bars.map(({ minute }) => (
                <span
                  key={minute}
                  className={`flex w-0 grow basis-0 justify-center whitespace-nowrap ${width}`}
                >
                  {(minute + 1) % labelEvery === 0 || labelEvery === 1 ? minute + 1 : ''}
                </span>
              ))}
            </div>
            <span className="col-start-2 text-sm">Minute</span>
          </div>

          <button
            type="button"
            className="mt-4 cursor-pointer underline underline-offset-4 print:hidden"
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
