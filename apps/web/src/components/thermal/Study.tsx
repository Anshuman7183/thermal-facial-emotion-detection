import type { ReactNode } from 'react'
import results from '../../thermal/results.json'
import { Bar, percent } from './Bar'

const { three, main: five, other: first, checks } = results
const { main, check, emotions, data, not_sure: notSure, rule } = three
const { mendeley, tufts } = main
const range = ([low = 0, high = 0]: number[]) => `${percent(low)} to ${percent(high)}`

/** How good the model is. Every number comes from the results file that the training wrote. */
export function HowGood() {
  return (
    <section aria-labelledby="good" className="border-t border-line pt-10">
      <h2 id="good">How good is it?</h2>
      <div className="mt-8 flex flex-wrap gap-x-16 gap-y-8">
        <Big number={percent(main.accuracy)}>
          right on people it had never seen, with {emotions.length} emotions. The 95% range is{' '}
          {range(main.range)}.
        </Big>
        <Big number={percent(main.guess)}>
          right by always giving the same answer, the best of the three.
        </Big>
      </div>
      <p className="mt-8">
        It is wrong for {percent(1 - main.accuracy)}. We put {main.people} people in 10 groups. Each
        time we trained without one group, and then tested on that group. Every person counts the
        same. The file on this page is trained on everybody, so it has no score of its own.
      </p>

      <div className="mt-12 grid gap-x-16 gap-y-12 lg:grid-cols-2">
        <div>
          <h3 className="font-display text-3xl font-bold">For each dataset</h3>
          <p className="mt-2 text-[0.95rem]">
            The two datasets have different people and different cameras. In the first one, the
            model beats guessing for {rule.mendeley_people_better_than_guess} of the 10 people. The
            rule for this page, fixed before the test, asked for {rule.mendeley_people_needed}.
          </p>
          <table className="mt-4 w-full max-w-lg tabular-nums">
            <thead className="text-left text-sm">
              <tr>
                {['Dataset', 'People', 'Right', '95% range', 'Guessing'].map((name) => (
                  <th key={name} scope="col" className="pr-2 pb-1 font-normal">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ['Mendeley', mendeley],
                  ['Tufts', tufts],
                  ['Both', main],
                ] as const
              ).map(([name, score]) => (
                <tr key={name} className="border-t border-line">
                  <th scope="row" className="py-2 text-left font-normal">
                    {name}
                  </th>
                  <td>{score.people}</td>
                  <td className="font-bold">{percent(score.accuracy)}</td>
                  <td>{range(score.range)}</td>
                  <td>{percent(score.guess)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Confusion />
      </div>

      <h3 className="mt-12 font-display text-3xl font-bold">It always names an emotion</h3>
      <p className="mt-2">
        The model with five emotions said “Not sure” when its highest score was too low. We used the
        same rule again: the lowest limit from which at least 60% of the answers on unseen people
        were right. All answers together already reach {percent(notSure.accuracy_when_sure)} of the
        pictures, so the limit is {percent(notSure.limit)}, and the highest of three scores is never
        that low. So look at the scores: an answer with three similar scores is little more than a
        guess.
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
        Right answers have a white frame. Here every picture counts the same, and most of them come
        from the first dataset.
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

/** The models before this one, in short. */
export function Before() {
  return (
    <section aria-labelledby="before" className="border-t border-line pt-10">
      <h2 id="before">Our model with five emotions</h2>
      <p className="mt-4">
        Before this one, a model on this page named five emotions: natural, happy, sad, angry and
        surprise. It learned from only 10 people. On people it had never seen it was right for{' '}
        {percent(five.accuracy)} of the pictures, and guessing gets {percent(five.guess)}. Our very
        first model got {percent(first.main.accuracy)}.
      </p>
      <p className="mt-4">
        <strong>Three emotions are easier than five,</strong> so the {percent(main.accuracy)} above
        and this {percent(five.accuracy)} can’t be compared directly.
      </p>
    </section>
  )
}

/** The three checks, told as a warning. */
export function Cheating() {
  const { strip, random } = checks
  const stories: [title: string, share: number, guess: number, text: string][] = [
    [
      'Only what is outside the head',
      check.accuracy,
      check.guess,
      `With the head blacked out, or for the already cropped Tufts pictures with only their average and contrast, a model with three emotions scored ${percent(check.accuracy)}. ${
        (check.range[0] ?? 0) > check.guess
          ? 'That is above guessing, so something other than the face may help the model.'
          : 'That can’t be told from guessing.'
      }`,
    ],
    [
      'Only the printed strip',
      strip.accuracy,
      five.guess,
      `The first camera prints the date, the time and the temperature on each picture, and most emotions were recorded on their own dates. A model with five emotions that only read this strip scored ${percent(strip.accuracy)}. It never saw a face. That is why we cut the strip off.`,
    ],
    [
      'The same people on both sides',
      random.accuracy,
      five.guess,
      `When we split the pictures by chance, the model with five emotions had already seen everybody in the test, and scored ${percent(random.accuracy)}. For a new person that number means nothing, so we don’t use it.`,
    ],
  ]
  return (
    <section aria-labelledby="cheating" className="border-t border-line pt-10">
      <h2 id="cheating">Three ways to get a false score</h2>
      <p className="mt-4">
        Pictures can give the answer away in ways that have nothing to do with a face. So we also
        tested models that cheat. These scores are warnings, not results.
      </p>
      <dl className="mt-8 grid gap-10 lg:grid-cols-3 lg:gap-12">
        {stories.map(([title, share, guess, text]) => (
          <div key={title}>
            <dt className="text-xl font-bold">{title}</dt>
            <dd className="mt-3">
              <span className="mb-2 block font-display text-5xl leading-none font-extrabold">
                {percent(share)}
              </span>
              <Bar share={share} guess={guess} />
              <p className="mt-3">{text}</p>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm">
        The white line is guessing. The new model learned from{' '}
        {data.mendeley.pictures.toLocaleString('en')} pictures of the first dataset and{' '}
        {data.tufts.pictures} of the second.
      </p>
    </section>
  )
}
