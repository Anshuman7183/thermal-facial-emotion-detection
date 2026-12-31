import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { HandCheck } from '../components/HandCheck'
import { percent } from '../components/thermal/Bar'
import { usePage } from '../lib/hooks'
import results from '../thermal/results.json'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-12 gap-y-5 border-t border-line pt-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <h2>{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  )
}

export function HowItWorks() {
  usePage('/how-it-works')
  return (
    <article className="space-y-14 pt-10 lg:pt-16">
      <header>
        <h1>How it works</h1>
        <p className="mt-6 text-xl">
          This is a research demo. It is not a product, and it should not be used to judge real
          students.
        </p>
      </header>

      <Section title="Two parts, two cameras">
        <p>
          <strong>Class view.</strong> A normal camera sees the whole room. The site finds the
          heads, works out which way each one is turned, and adds them up into class totals for each
          minute.
        </p>
        <p>
          <strong>Thermal close-up.</strong> A thermal camera records heat, not light. For one face
          about 1 metre away, a separate model guesses an acted emotion from the heat pattern. It
          stays apart from the class view, and nothing from it is saved.
        </p>
        <p>
          One camera can’t do both jobs. At 8 metres, a whole face is less than 7 pixels wide on a
          low-cost thermal camera.
        </p>
      </Section>

      <Section title="How the class view counts">
        <ol className="list-decimal space-y-3 pl-6">
          <li>Every 2 seconds, or slower on a slow computer, the page takes one frame.</li>
          <li>
            A model inside your browser finds the heads, and which way each one is turned: one of 8
            directions. Heads far from the camera are small, so it can look more than once: three
            times for a large class, at the whole frame and then at its left and right parts, and
            seven times for a large room, at the whole frame and then at six parts.
          </li>
          <li>
            You say where the camera stands. A head turned to the board, or one step of 45 degrees
            to either side, counts as facing the front. Any other direction counts as turned away.
          </li>
          <li>When the model is not sure enough, the head counts as “can’t tell”.</li>
          <li>The frame is dropped, and only the totals are kept, in this browser.</li>
        </ol>
      </Section>

      <Section title="How the thermal close-up works">
        <ol className="list-decimal space-y-3 pl-6">
          <li>You choose a thermal picture, its colours, and a box around the head.</li>
          <li>
            The page turns the colours into grey, where brighter is warmer, and cuts out the head.
          </li>
          <li>
            Our own small model gives a score to three emotions: neutral, happy and surprised. The
            page names the highest one, also when the scores are close.
          </li>
          <li>All of this happens inside your browser. The picture is not sent or saved.</li>
        </ol>
        <p>
          <strong>How we tested it.</strong> We put {results.three.main.people} people in 10 groups.
          Each time we trained the model without one group, and tested it on that group. It was
          right for {percent(results.three.main.accuracy)}, and always giving the same answer gets{' '}
          {percent(results.three.main.guess)}. The rule for naming an emotion was fixed before the
          test.
        </p>
        <p>
          <strong>It is our third model.</strong> The one before it named five emotions, learned
          from only 10 people, and was right for {percent(results.main.accuracy)}. Three emotions
          are easier than five, so the two scores can’t be compared directly.
        </p>
        <p>
          <strong>What we cut off.</strong> The camera prints the date and time on each picture. A
          model with five emotions that only read that strip was right for{' '}
          {percent(results.checks.strip.accuracy)}, without seeing a face. The{' '}
          <Link to="/thermal-close-up">Thermal close-up page</Link> has all the scores.
        </p>
      </Section>

      <Section title="How a lesson is saved">
        <p>
          <strong>First it is only in your browser.</strong> The report, the CSV file and the print
          are made there, without an account. A reload or a closed page loses a lesson that isn’t
          saved.
        </p>
        <p>
          <strong>Save sends class totals.</strong> For each minute, that is the number of frames
          and the sum of each group. With them go the name, your note, the start time, the length
          and where the lesson came from. Our server refuses anything else. The{' '}
          <Link to="/lessons">Lessons page</Link> has the full list, and tells how to delete it.
        </p>
        <p>
          <strong>Minutes to look at.</strong> The report picks at most three minutes in which the
          share facing the front was at least 10 points below the average of the same lesson. We
          chose the 10 points ourselves. The numbers can’t say why it fell.
        </p>
        <p>
          <strong>Signing in.</strong> You choose a username and a password, and get a recovery
          code. The server keeps them scrambled, so nobody can read them there. One cookie keeps you
          signed in for 7 days. It is not used for anything else.
        </p>
      </Section>

      <Section title="Privacy rules">
        <p>
          <strong>Class totals only.</strong> The site never stores, shows or exports a label,
          score, name or ID for one student.
        </p>
        <p>
          <strong>Pictures stay with you.</strong> Video frames, face pictures and face measurements
          are never saved or uploaded. The models run inside your browser.
        </p>
        <p>
          <strong>No training pictures.</strong> The pictures used to train a model show real
          people, so they never appear on this site or in its code.
        </p>
        <p>
          <strong>Nothing about who someone is.</strong> The class view’s model can also guess age
          group and sex. The site throws those answers away before it does anything else.
        </p>
      </Section>

      <Section title="Known limits">
        <p>
          <strong>A face does not prove what someone feels.</strong> People show the same feeling in
          different ways. A model’s answer is a guess about a picture, not a fact about a person.
        </p>
        <HandCheck />
        <p>
          <strong>The thermal model learned from 122 people.</strong> They acted the emotions in
          front of two cameras. Of the 112 people in the Tufts dataset, 74 are women. The other 10
          all seem to be men.
        </p>
        <p>
          <strong>The total can be too low or too high.</strong> The class view can miss small heads
          far from the camera, and it can take something else for a head, such as a reflection in a
          window.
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

      <Section title="Credits">
        <p>
          <strong>Made with DINOv3.</strong> The class view uses{' '}
          <a href="https://github.com/PINTO0309/PINTO_model_zoo/tree/main/472_DEIMv2-Wholebody34">
            DEIMv2-Wholebody34
          </a>
          , a model made by PINTO0309 and{' '}
          <a href="https://huggingface.co/paulingalls/deimv2-wholebody34-n-onnx">
            packaged by paulingalls
          </a>
          . Its licences are <a href="/models/LICENSE-APACHE-2.0.txt">Apache 2.0</a> and Meta’s{' '}
          <a href="/models/LICENSE-DINOV3.md">DINOv3 License</a>. They do not endorse this site.
        </p>
        <p>
          <a href="https://github.com/microsoft/onnxruntime">ONNX Runtime</a> by Microsoft runs the
          models in the browser, under the MIT License.
        </p>
        <p>
          The two sample clips are stock clips from Pexels. The{' '}
          <Link to="/class-view">class view page</Link> says who made them and how we changed them.
        </p>
        <p>
          The thermal model was trained on the{' '}
          <a href="https://doi.org/10.17632/8885sc9p4z.1">Comprehensive Facial Thermal Dataset</a>{' '}
          and the <a href="http://tdface.ece.tufts.edu/">Tufts Face Database</a>. It started from a
          network of{' '}
          <a href="https://github.com/HSE-asavchenko/face-emotion-recognition">EmotiEffLib</a>, and
          it is for non-commercial research only. The{' '}
          <Link to="/thermal-close-up">Thermal close-up page</Link> has all its credits, and those
          of the two sample pictures.
        </p>
      </Section>
    </article>
  )
}
