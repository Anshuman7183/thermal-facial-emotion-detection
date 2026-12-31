import { Before, Cheating, HowGood } from '../components/thermal/Study'
import { TryIt } from '../components/thermal/TryIt'
import { usePage } from '../lib/hooks'
import { RULE, THERMAL_SAMPLES } from '../thermal/thermal'

export function ThermalCloseUp() {
  usePage('/thermal-close-up')
  return (
    <article className="space-y-14 pt-10 lg:pt-16">
      <header>
        <h1>Thermal close-up</h1>
        <p className="mt-6 text-xl">
          Can a computer read an emotion from the heat of a face? We trained a small model to try,
          with three acted emotions: neutral, happy and surprised. It is better than guessing, but
          it is still wrong at times.
        </p>
      </header>
      {/* The rule was fixed before training. Without it, the page only shows the study. */}
      {RULE.passed && <TryIt />}
      <HowGood />
      <Before />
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
          <strong>It learned from 122 people.</strong> In the Tufts dataset there are 74 women and
          38 men. The 10 people of the other one all seem to be men. We don’t know how it does with
          other people.
        </li>
        <li>
          <strong>Two cameras.</strong> Pictures from other cameras, glasses and other colours can
          all give wrong answers. So can any other emotion: the model only knows these three.
        </li>
        <li>
          <strong>The score may be slightly too kind.</strong> We chose how to cut out the head, and
          this recipe, after several attempts on 10 of the 122 people.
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
        The model was trained on two datasets. The first is the{' '}
        <a href="https://doi.org/10.17632/8885sc9p4z.1">Comprehensive Facial Thermal Dataset</a> by
        Mohamed Fawzi Abdelshafie Abuhussein, Ashraf Darwish and Aboul Ella Hassanien (
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>,{' '}
        <a href="https://arxiv.org/abs/2407.09494">paper</a>). The second is the{' '}
        <a href="http://tdface.ece.tufts.edu/">Tufts Face Database</a>, for non-commercial research
        only: K. Panetta, Q. Wan, S. Agaian and others, “A comprehensive database for benchmarking
        imaging systems”, IEEE TPAMI, 2018. The pictures show real people, so none of them is on
        this site.
      </p>
      <p>
        It started from <code>enet_b0_8_best_afew</code>, a network by Andrey Savchenko from{' '}
        <a href="https://github.com/HSE-asavchenko/face-emotion-recognition">EmotiEffLib</a> (
        <a href="/models/LICENSE-APACHE-2.0.txt">Apache 2.0</a>), which learned emotions from the
        photos of <a href="https://doi.org/10.1109/TAFFC.2017.2740923">AffectNet</a>. We retrained
        its last part. AffectNet and Tufts are for non-commercial research, so{' '}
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
