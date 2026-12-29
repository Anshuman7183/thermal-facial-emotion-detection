import type { ReactNode } from 'react'
import { Link } from 'react-router'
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
          students. The class view works today. The thermal part is not built yet.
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
          about 1 metre away, a separate model will read the emotion from the heat pattern.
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
          <li>The frame is dropped, and only the totals are kept, until you leave the page.</li>
        </ol>
      </Section>

      <Section title="Privacy rules">
        <p>
          <strong>Class totals only.</strong> The class view never stores, shows or exports a label,
          score, name or ID for one student.
        </p>
        <p>
          <strong>Pictures stay with you.</strong> Video frames, face pictures and face measurements
          are never saved or uploaded. The model runs inside your browser.
        </p>
        <p>
          <strong>No training pictures.</strong> The pictures used to train a model show real
          people, so they never appear on this site or in its code.
        </p>
        <p>
          <strong>Nothing about who someone is.</strong> The model can also guess age group and sex.
          The site throws those answers away before it does anything else.
        </p>
      </Section>

      <Section title="Known limits">
        <p>
          <strong>A face does not prove what someone feels.</strong> People show the same feeling in
          different ways. A model’s answer is a guess about a picture, not a fact about a person.
        </p>
        <p>
          <strong>Nobody has checked the counts yet.</strong> They have not been compared with a
          hand count, so this site gives no accuracy score. The model can miss small heads far from
          the camera, and it can take something else for a head.
        </p>
        <p>
          <strong>Looking down is not recognised yet.</strong> A student who looks down at a
          notebook can be counted as turned away or can’t tell, even while taking notes.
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
          model in the browser, under the MIT License.
        </p>
        <p>
          The two sample clips are stock clips from Pexels. The{' '}
          <Link to="/class-view">class view page</Link> says who made them and how we changed them.
        </p>
      </Section>
    </article>
  )
}
