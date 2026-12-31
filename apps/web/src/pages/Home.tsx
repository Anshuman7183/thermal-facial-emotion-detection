import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { MAIN, OTHER } from '../components/Button'
import { DistanceDemo } from '../components/DistanceDemo'
import { percent } from '../components/thermal/Bar'
import { usePage } from '../lib/hooks'
import results from '../thermal/results.json'

const CODE = 'https://github.com/Anshuman7183/thermal-facial-emotion-detection/blob/main'

export function Home() {
  usePage('/')
  return (
    <>
      <header className="pt-10 lg:pt-16">
        <h1 className="max-w-[22ch]">
          Count who faces the front of a class, and try to read an emotion from the heat of a face
        </h1>
        <p className="mt-8 flex flex-wrap gap-4 [&_a]:no-underline">
          <Link to="/class-view?sample=lecture-hall" className={MAIN}>
            Count a sample class
          </Link>
          <Link to="/thermal-close-up?sample=glasses" className={OTHER}>
            Try a thermal face
          </Link>
        </p>
      </header>

      <section aria-label="Three facts" className="mt-14 border-t border-line pt-10">
        <dl className="grid gap-10 lg:grid-cols-3 lg:gap-12">
          <Fact
            name={`${percent(results.three.main.accuracy)} right, and guessing gets ${percent(results.three.main.guess)}`}
            proof={<Link to="/thermal-close-up#good">See the whole test</Link>}
          >
            That is our thermal model on people it had never seen, with{' '}
            {results.three.emotions.length} acted emotions: neutral, happy and surprised.
          </Fact>
          <Fact
            name="Everything runs in your browser"
            proof={<a href={`${CODE}/apps/web/e2e/privacy.spec.ts`}>See the test that checks it</a>}
          >
            Your video and your pictures are never sent anywhere. The class view shows totals for
            the whole class, and nothing about one student.
          </Fact>
          <Fact
            name="38 to 43 of about 45 people"
            proof={
              <a href={`${CODE}/docs/RESULTS.md#the-lecture-hall-sample`}>See how we checked</a>
            }
          >
            That is what the page counts in our sample of a full lecture hall. We checked a few
            frames by eye.
          </Fact>
        </dl>
      </section>

      <section aria-labelledby="distance-demo" className="mt-20 border-t border-line pt-10">
        <div className="grid gap-x-12 gap-y-7 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-y-6">
          <h2 id="distance-demo" className="lg:col-span-2 lg:text-[5.3vw]">
            How far away can a camera still see a face?
          </h2>
          <p>
            The project needs two cameras: a normal one for a class of up to 50 students, and a
            thermal one for a single face at 1 metre. Move the face to see why.
          </p>
          <DistanceDemo />
        </div>
      </section>

      <p className="mt-16 border-t border-line pt-10 text-xl">
        There is also <Link to="/lessons/example">a lesson report</Link> with made-up numbers, and{' '}
        <Link to="/how-it-works">How it works</Link> says what both parts get wrong.
      </p>
    </>
  )
}

function Fact({ name, proof, children }: { name: string; proof: ReactNode; children: ReactNode }) {
  return (
    <div>
      <dt className="font-display text-3xl leading-tight font-bold">{name}</dt>
      <dd className="mt-3">
        <p>{children}</p>
        <p className="mt-3">{proof}</p>
      </dd>
    </div>
  )
}
