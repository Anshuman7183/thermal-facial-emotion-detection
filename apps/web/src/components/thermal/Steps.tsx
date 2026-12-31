import results from '../../thermal/results.json'
import { percent } from './Bar'

const { main, other, step, checks } = results

/** A difference in points, with its sign: "+7", "−3" or "0". */
const points = (share: number) => {
  const rounded = Math.round(share * 100)
  if (rounded === 0) return '0'
  return `${rounded < 0 ? '−' : '+'}${String(Math.abs(rounded))}`
}

/** From our first model to the one on the page, person by person. */
export function Steps() {
  return (
    <section aria-labelledby="steps" className="border-t border-line pt-10">
      <h2 id="steps">From our first model to this one</h2>
      <p className="mt-4">
        Our first model was right for {percent(other.main.accuracy)} of the pictures of people it
        had never seen, and for {percent(other.checks.random.accuracy)} when it already knew the
        people. So much of what it learned was about those people. The model on this page started
        from a network that already knew emotions from normal photos. We retrained only its last
        part on thermal pictures.
      </p>

      <div className="mt-10">
        <h3 className="font-display text-3xl font-bold">Person by person</h3>
        <p className="mt-2 text-[0.95rem]">
          Better for {step.people_better} of the 10 people. On average the change is{' '}
          {points(step.difference)} points, with a 95% range of {points(step.range[0] ?? 0)} to{' '}
          {points(step.range[1] ?? 0)}. The rule for changing the model was fixed before the test:
          better on average, and for at least {results.replace.people_needed} people.
        </p>
        <table className="mt-4 w-full max-w-lg text-right tabular-nums">
          <thead className="text-sm">
            <tr>
              {['Person', 'First model', 'This model', 'Points'].map((name, i) => (
                <th
                  key={name}
                  scope="col"
                  className={`pb-1 font-normal ${i === 0 ? 'text-left' : ''}`}
                >
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {main.people.map(({ person, accuracy }, i) => (
              <tr key={person} className="border-t border-line">
                <th scope="row" className="py-1 text-left font-normal">
                  {person}
                </th>
                <td>{percent(other.main.people[i]?.accuracy ?? 0)}</td>
                <td className="font-bold">{percent(accuracy)}</td>
                <td>{points(step.people[i] ?? 0)}</td>
              </tr>
            ))}
            <tr className="border-t-2 border-ink font-bold">
              <th scope="row" className="py-1 text-left">
                All
              </th>
              <td>{percent(other.main.accuracy)}</td>
              <td>{percent(main.accuracy)}</td>
              <td>{points(step.difference)}</td>
            </tr>
          </tbody>
        </table>
        <p className="mt-3 text-[0.95rem]">
          With people it already knew, this model scored {percent(checks.random.accuracy)}. So a new
          person is still much harder for it.
        </p>
      </div>
      <p className="mt-10">
        <strong>The score may be slightly too kind.</strong> We chose this recipe from several
        attempts on the same 10 people. A clean check needs new people.
      </p>
    </section>
  )
}
