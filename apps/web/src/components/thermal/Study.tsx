import type { ReactNode } from 'react'
import results from '../../thermal/results.json'
import { Bar, percent } from './Bar'

const { main, checks, emotions, data, not_sure: notSure, rule } = results

/** How good the model is. Every number comes from the results file that the training wrote. */
export function HowGood() {
  return (
    <section aria-labelledby="good" className="border-t border-line pt-10">
      <h2 id="good">How good is it?</h2>
      <div className="mt-8 flex flex-wrap gap-x-16 gap-y-8">
        <Big number={percent(main.accuracy)}>
          right on people it had never seen. The 95% range is {percent(main.range[0] ?? 0)} to{' '}
          {percent(main.range[1] ?? 0)}.
        </Big>
        <Big number={percent(main.guess)}>right by always guessing the most common emotion.</Big>
      </div>
      <p className="mt-8">
        So it is better than guessing, but wrong {main.accuracy > 0.5 ? 'less' : 'more'} than half
        of the time. We trained it 10 times, each time without one person, and then tested it on
        that person: {main.pictures.toLocaleString('en')} pictures in total. The file on this page
        is trained on all 10 people, so it has no score of its own.
      </p>

      <div className="mt-12 grid gap-x-16 gap-y-12 lg:grid-cols-2">
        <div>
          <h3 className="font-display text-3xl font-bold">For each person</h3>
          <p className="mt-2 text-[0.95rem]">
            It beats guessing for {rule.people_better_than_guess} of the 10 people. The white line
            is guessing: the share of that person’s own most common emotion.
          </p>
          <table className="mt-4 w-full max-w-lg tabular-nums">
            <thead className="text-left text-sm">
              <tr>
                <th scope="col" className="w-20 font-normal">
                  Person
                </th>
                <td />
                <th scope="col" className="w-14 text-right font-normal">
                  Right
                </th>
                <th scope="col" className="w-20 text-right font-normal">
                  Guessing
                </th>
              </tr>
            </thead>
            <tbody>
              {main.people.map(({ person, accuracy, guess }) => (
                <tr key={person}>
                  <th scope="row" className="py-1 text-left font-normal">
                    {person}
                  </th>
                  <td>
                    <Bar share={accuracy} guess={guess} />
                  </td>
                  <td className="text-right font-bold">{percent(accuracy)}</td>
                  <td className="text-right">{percent(guess)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Confusion />
      </div>

      <h3 className="mt-12 font-display text-3xl font-bold">When it says “Not sure”</h3>
      <p className="mt-2">
        The page names an emotion only when the highest score is {percent(notSure.limit)} or more.
        We took the lowest limit from which at least 60% of the answers on unseen people were right.
        That leaves {percent(notSure.share_answered)} of the pictures with an answer, and{' '}
        {percent(notSure.accuracy_when_sure)} of those answers were right. The limit was chosen on
        the same pictures, so this is slightly too kind.
      </p>
    </section>
  )
}

function Big({ number, children }: { number: string; children: ReactNode }) {
  return (
    <p className="max-w-64">
      <strong className="block font-display text-8xl leading-none font-extrabold">{number}</strong>
      <span className="mt-2 block">{children}</span>
    </p>
  )
}

/** How often each real emotion got each answer. */
function Confusion() {
  return (
    <div>
      <h3 className="font-display text-3xl font-bold">What it mixes up</h3>
      <p className="mt-2 text-[0.95rem]" id="confusion">
        Each row is one acted emotion, and shows the share of its pictures that got each answer.
        Right answers have a white frame.
      </p>
      <table aria-describedby="confusion" className="mt-4 w-full max-w-xl text-center tabular-nums">
        <thead className="text-xs sm:text-sm">
          <tr>
            <td className="text-left">Acted ↓ Answer →</td>
            {emotions.map((answer) => (
              <th key={answer} scope="col" className="px-0.5 pb-1 font-normal capitalize">
                {answer}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {main.confusion.map((row, i) => {
            const all = row.reduce((sum, count) => sum + count, 0)
            return (
              <tr key={emotions[i]}>
                <th scope="row" className="pr-2 text-left text-sm font-normal capitalize">
                  {emotions[i]}
                </th>
                {row.map((count, j) => (
                  <td
                    key={emotions[j]}
                    className={`h-11 ${i === j ? 'font-bold outline-2 -outline-offset-2 outline-ink' : ''}`}
                    // At most half orange, so the number stays easy to read.
                    style={{
                      background: `color-mix(in srgb, var(--color-front) ${percent((count / all) * 0.7)}, var(--color-ground))`,
                    }}
                  >
                    {percent(count / all)}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/** The three checks, told as a warning. */
export function Cheating() {
  const { strip, outside, random } = checks
  const stories: [title: string, share: number, text: string][] = [
    [
      'Only the printed strip',
      strip.accuracy,
      `The camera prints the date, the time and the temperature on each picture, and most emotions were recorded on their own dates. A model that only read this strip scored ${percent(strip.accuracy)}${strip.accuracy > main.accuracy ? ', which is more than the one that sees the face' : ''}. It never saw a face. That is why we cut the strip off.`,
    ],
    [
      'Only what is outside the head',
      outside.accuracy,
      `With the head blacked out, a model scored ${percent(outside.accuracy)}, and guessing gets ${percent(outside.guess)}. ${
        (outside.range[0] ?? 0) > outside.guess
          ? 'That is a little above guessing, so the room or the clothes may help the model slightly.'
          : 'That can’t be told from guessing.'
      }`,
    ],
    [
      'The same people on both sides',
      random.accuracy,
      `When we split the pictures by chance, the model had already seen everybody in the test, and scored ${percent(random.accuracy)}. For a new person that number means nothing, so we don’t use it.`,
    ],
  ]
  return (
    <section aria-labelledby="cheating" className="border-t border-line pt-10">
      <h2 id="cheating">Three ways to get a false score</h2>
      <p className="mt-4">
        The {data.used.toLocaleString('en')} pictures give the answer away in ways that have nothing
        to do with a face. So we also tested models that cheat. These scores are warnings, not
        results.
      </p>
      <dl className="mt-8 grid gap-10 lg:grid-cols-3 lg:gap-12">
        {stories.map(([title, share, text]) => (
          <div key={title}>
            <dt className="text-xl font-bold">{title}</dt>
            <dd className="mt-3">
              <span className="mb-2 block font-display text-5xl leading-none font-extrabold">
                {percent(share)}
              </span>
              <Bar share={share} guess={main.guess} />
              <p className="mt-3">{text}</p>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm">The white line is guessing.</p>
    </section>
  )
}
