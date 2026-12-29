import type { ReactNode } from 'react'
import { usePageTitle } from '../lib/hooks'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-12 gap-y-5 border-t border-line pt-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <h2>{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  )
}

export function HowItWorks() {
  usePageTitle('How it works')
  return (
    <article className="space-y-14 pt-10 lg:pt-16">
      <header>
        <h1>How it works</h1>
        <p className="mt-6 text-xl">
          This is a research demo. It is not a product, and it should not be used to judge real
          students. This page describes the plan, and most of it is not built yet.
        </p>
      </header>

      <Section title="Two parts, two cameras">
        <p>
          <strong>Class view.</strong> A normal camera sees the whole room. The site will find the
          faces, work out which way each head is turned, and add them up into class totals for each
          minute.
        </p>
        <p>
          <strong>Thermal close-up.</strong> A thermal camera records heat, not light. For one face
          about 1 metre away, a separate model will read the emotion from the heat pattern.
        </p>
        <p>
          One camera can’t do both jobs. At 8 metres, a whole face is less than 7 pixels wide on a
          low-cost thermal camera.
        </p>
      </Section>

      <Section title="Privacy rules">
        <p>
          <strong>Class totals only.</strong> The class view never stores, shows or exports a label,
          score, name or ID for one student.
        </p>
        <p>
          <strong>Pictures stay with you.</strong> Video frames, face pictures and face measurements
          are never saved or uploaded. The models will run inside your browser.
        </p>
        <p>
          <strong>No pictures of real people.</strong> The pictures used to train a model show real
          people, so they never appear on this site or in its code.
        </p>
      </Section>

      <Section title="Known limits">
        <p>
          <strong>A face does not prove what someone feels.</strong> People show the same feeling in
          different ways. A model’s answer is a guess about a picture, not a fact about a person.
        </p>
        <p>
          <strong>Looking down is not the same as not listening.</strong> A student may be taking
          notes.
        </p>
        <p>
          <strong>EU law bans this use in schools.</strong> Under{' '}
          <a href="https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-5">
            Article 5 of the EU AI Act
          </a>
          , AI must not be used to infer people’s emotions in schools or at work, except for medical
          or safety reasons. So the emotion part is for research only, not for a classroom.
        </p>
        <p>
          <strong>Some numbers are assumed.</strong> The demo on the home page assumes a thermal
          camera 256 pixels wide with a 40 degree view. A real camera can be different.
        </p>
      </Section>
    </article>
  )
}
