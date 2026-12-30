import { Steps } from '../components/thermal/Steps'
import { Cheating, HowGood } from '../components/thermal/Study'
import { TryIt } from '../components/thermal/TryIt'
import { usePageTitle } from '../lib/hooks'
import results from '../thermal/results.json'
import { THERMAL_SAMPLES } from '../thermal/thermal'

export function ThermalCloseUp() {
  usePageTitle('Thermal close-up')
  return (
    <article className="space-y-14 pt-10 lg:pt-16">
      <header>
        <h1>Thermal close-up</h1>
        <p className="mt-6 text-xl">
          Can a computer read an emotion from the heat of a face? We trained a small model to try.
          It is better than guessing, but often wrong.
        </p>
      </header>
      {/* The rule was fixed before training. Without it, the page only shows the study. */}
      {results.rule.passed && <TryIt />}
      <HowGood />
      <Steps />
      <Cheating />
      <Limits />
      <Credits />
    </article>
  )
}

function Limits() {
  return (
    <section aria-labelledby="limits" className="border-t border-line pt-10">
      <h2 id="limits">What it can’t do</h2>
      <ul className="mt-5 list-disc space-y-3 pl-5">
        <li>
          <strong>A face doesn’t prove a feeling.</strong> The people in the pictures acted the
          emotions. Real feelings look different, and differ from person to person.
        </li>
        <li>
          <strong>Never use it to judge students, or for health or work.</strong> The EU even bans
          reading emotions in schools and at work, except for medical or safety reasons.
        </li>
        <li>
          <strong>It learned from only 10 people,</strong> and all of them seem to be men. We don’t
          know how it does with anyone else.
        </li>
        <li>
          <strong>One camera, mostly side views.</strong> Pictures from other cameras, faces from
          the front, glasses and other colours can all give wrong answers.
        </li>
        <li>
          <strong>The score may be slightly too kind.</strong> We chose how to cut out the head, and
          this recipe, after several attempts on the same 10 people. A clean check needs new people.
        </li>
      </ul>
    </section>
  )
}

function Credits() {
  return (
    <section
      aria-labelledby="credits"
      className="border-t border-line pt-10 text-[0.95rem] [&_p]:mt-4"
    >
      <h2 id="credits">Credits</h2>
      <p>
        The model was trained on the{' '}
        <a href="https://doi.org/10.17632/8885sc9p4z.1">Comprehensive Facial Thermal Dataset</a> by
        Mohamed Fawzi Abdelshafie Abuhussein, Ashraf Darwish and Aboul Ella Hassanien (
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>,{' '}
        <a href="https://arxiv.org/abs/2407.09494">paper</a>). Its pictures show real people, so
        none of them is on this site.
      </p>
      <p>
        It started from <code>enet_b0_8_best_afew</code>, a network by Andrey Savchenko from{' '}
        <a href="https://github.com/HSE-asavchenko/face-emotion-recognition">EmotiEffLib</a> (
        <a href="/models/LICENSE-APACHE-2.0.txt">Apache 2.0</a>), which learned emotions from the
        photos of <a href="https://doi.org/10.1109/TAFFC.2017.2740923">AffectNet</a>. We retrained
        its last part. AffectNet is for non-commercial research, so{' '}
        <strong>our model is for non-commercial research only</strong>. The makers have nothing to
        do with this project and do not endorse it.
      </p>
      {THERMAL_SAMPLES.map(({ name, title, credit, licence, licencePage, page }) => (
        <p key={name}>
          Sample “{name}”: <a href={page}>{title}</a> by {credit},{' '}
          <a href={licencePage}>{licence}</a>, not changed. The maker has nothing to do with this
          project and does not endorse it.
        </p>
      ))}
    </section>
  )
}
