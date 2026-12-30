import { Link } from 'react-router'
import { DistanceDemo } from '../components/DistanceDemo'
import { usePageTitle } from '../lib/hooks'

export function Home() {
  usePageTitle('Home')
  return (
    <>
      <div className="grid gap-x-12 gap-y-7 pt-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-y-6">
        <h1 className="lg:col-span-2 lg:text-[5.3vw]">
          How far away can a camera still see a face?
        </h1>
        <p>
          This research demo is made to show a teacher how a class of up to 50 students is following
          a lesson. It needs two cameras. Move the face to see why.
        </p>
        <DistanceDemo />
      </div>

      <section className="mt-20 border-t border-line pt-10">
        <h2>So the project has two parts</h2>
        <dl className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <dt className="font-display text-3xl font-bold">Normal camera, for the whole class</dt>
            <dd className="mt-3">
              <p>
                It counts how many students are facing the front, and how many are turned away, as
                class totals for each minute.
              </p>
              <p className="mt-3">
                <Link to="/class-view">Open the class view</Link>
              </p>
            </dd>
          </div>
          <div>
            <dt className="font-display text-3xl font-bold">
              Thermal camera, for one face at 1 metre
            </dt>
            <dd className="mt-3">
              <p>
                A small model that we trained guesses an acted emotion from the pattern of heat on
                the face. It is better than guessing, but often wrong.
              </p>
              <p className="mt-3">
                <Link to="/thermal-close-up">Open the thermal close-up</Link>
              </p>
            </dd>
          </div>
        </dl>
        <p className="mt-10">
          Both parts work today, and <Link to="/lessons/example">a lesson report</Link> shows the
          class totals minute by minute. But both make many mistakes.{' '}
          <Link to="/how-it-works">How it works</Link> says how we checked that.
        </p>
      </section>
    </>
  )
}
