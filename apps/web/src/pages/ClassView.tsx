import { useEffect, useState, useSyncExternalStore } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Button, MAIN, OTHER } from '../components/Button'
import { MinuteChart } from '../components/class/MinuteChart'
import { Now } from '../components/class/Now'
import { Picture } from '../components/class/Picture'
import { SetUp } from '../components/class/SetUp'
import { HandCheck } from '../components/HandCheck'
import { headsIn } from '../engine/counting'
import type { EngineInfo } from '../engine/messages'
import { SAMPLES } from '../engine/samples'
import { ClassSession, type Problem, type State } from '../engine/session'
import { setCurrentLesson } from '../lesson/current'
import { lessonOf } from '../lesson/lesson'
import { usePage } from '../lib/hooks'

const PROBLEMS: Record<Problem, [title: string, help: string]> = {
  'no-camera': [
    'No camera was found',
    'Connect a camera and try again, or open a video file instead.',
  ],
  'camera-refused': [
    'The browser is not allowed to use the camera',
    'Allow the camera for this site in the browser’s address bar, then try again. You can also open a video file.',
  ],
  'camera-busy': [
    'The camera did not start',
    'Another program may be using it. Close that program and try again.',
  ],
  'camera-stopped': [
    'The camera stopped',
    'It may have been unplugged or switched off. The totals so far are still on this page.',
  ],
  'bad-video': [
    'This video can’t be opened',
    'The file may be damaged, or this browser can’t play its format. An MP4 file with H.264 video works in most browsers.',
  ],
  'no-sample': [
    'The sample clip did not open',
    'Check the internet connection, then press the button again. If that doesn’t help, this browser can’t play its format, an MP4 file with H.264 video. Chrome and Edge can.',
  ],
  'no-frame': [
    'This browser does not give the pictures of the video to the page',
    'So nothing can be counted here. Try the newest version of Chrome or Edge.',
  ],
  download: [
    'The model did not download',
    'Check the internet connection, then press the button again.',
  ],
  unsupported: [
    'This browser can’t run the model',
    'Try the newest version of Chrome or Edge on a computer.',
  ],
  memory: [
    'There is not enough memory',
    'Close other tabs and programs, choose “Small class”, or use a smaller video.',
  ],
  stopped: [
    'The model stopped working',
    'Open the video or webcam again. If it happens again, reload the page.',
  ],
}

const SAYS: Record<State['phase'], string> = {
  choose: '',
  opening: 'Opening. If the browser asks to use the camera, choose Allow.',
  setup: 'Check the set-up, then start.',
  loading: 'Getting the model ready.',
  running: 'Counting. Keep this tab open and in front.',
  paused: 'Paused.',
}

const megabytes = (bytes: number) => (bytes / 1_000_000).toFixed(0)

function engineName({ runner, threads }: EngineInfo): string {
  if (runner === 'webgpu') return 'the graphics card (WebGPU)'
  return `the processor (WebAssembly, ${String(threads)} ${threads === 1 ? 'thread' : 'threads'})`
}

export function ClassView() {
  usePage('/class-view')
  const [session] = useState(() => new ClassSession())
  const state = useSyncExternalStore(session.subscribe, session.getState)
  const { phase, problem } = state
  const navigate = useNavigate()
  const lesson = phase === 'choose' ? lessonOf(state) : null

  // A link can choose a sample, such as the one on the home page.
  const wanted = useSearchParams()[0].get('sample')
  useEffect(() => {
    const sample = SAMPLES.find(({ id }) => id === wanted)
    if (sample) void session.openSample(sample)
    return () => {
      session.dispose()
    }
  }, [session, wanted])

  const counting = phase === 'running' || phase === 'paused'
  const settingUp = phase === 'setup' || phase === 'loading'

  return (
    <article className="pt-10 lg:pt-16">
      <h1>Class view</h1>
      <p className="mt-6 text-xl">
        See how many students are facing the front, as totals for the whole class. The video is read
        inside this browser and is never sent anywhere.
      </p>

      {problem && (
        <div role="alert" className="mt-8 border-l-3 border-ink pl-5">
          <strong className="block text-xl">{PROBLEMS[problem][0]}</strong>
          <p>{PROBLEMS[problem][1]}</p>
        </div>
      )}

      <div className="mt-10 grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,8fr)_minmax(0,5fr)]">
        <div>
          <Picture session={session} state={state}>
            <Choose session={session} opening={phase === 'opening'} />
          </Picture>

          {(counting || settingUp) && (
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
              {phase === 'running' && (
                <Button
                  look={MAIN}
                  onClick={() => {
                    session.pause()
                  }}
                >
                  Pause
                </Button>
              )}
              {phase === 'paused' && (
                <Button
                  look={MAIN}
                  onClick={() => {
                    session.go()
                  }}
                >
                  Go on
                </Button>
              )}
              <Button
                look={OTHER}
                onClick={() => {
                  session.stop()
                }}
              >
                {counting ? 'Stop' : 'Choose something else'}
              </Button>
              <label className="flex cursor-pointer items-center gap-2 py-1">
                <input
                  type="checkbox"
                  className="size-5 accent-ink"
                  checked={state.blur}
                  onChange={(event) => {
                    session.setBlur(event.target.checked)
                  }}
                />
                Blur the heads
              </label>
            </div>
          )}

          <p aria-live="polite" className="mt-3">
            {state.ended
              ? 'The video has ended. The totals stay until you start again.'
              : SAYS[phase]}
          </p>
          {lesson && (
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Button
                look={MAIN}
                onClick={() => {
                  setCurrentLesson(lesson)
                  void navigate('/lessons/new')
                }}
              >
                See the lesson
              </Button>
              <span>The totals as a report, to save, download or print.</span>
            </div>
          )}
          {settingUp && state.blur && (
            <p className="mt-3 text-[0.95rem]">
              The whole picture is blurred until the first heads are found.
            </p>
          )}
          {counting && state.totals && headsIn(state.totals) === 0 && (
            <p className="mt-3 border-l-3 border-ink pl-5">
              <strong>No heads found in the last frame.</strong> Check that the camera points at the
              class and that the room is light enough. If you use a box, check that it is in the
              right place.
            </p>
          )}
          {counting && state.engine && (
            <p className="mt-3 text-[0.95rem]">
              {state.frameTime !== null && (
                <>
                  The last frame took{' '}
                  <span data-testid="frame-time">{(state.frameTime / 1000).toFixed(2)}</span>{' '}
                  seconds.{' '}
                </>
              )}
              The model runs on {engineName(state.engine)}. The picture changes each time a frame is
              read: every 2 seconds, or slower.
            </p>
          )}
        </div>

        {settingUp ? (
          <section aria-labelledby="set-up">
            <h2 id="set-up" className="mb-6">
              Set up
            </h2>
            <SetUp session={session} state={state} />
            <Start session={session} state={state} />
          </section>
        ) : (
          <section aria-labelledby="now">
            <h2 id="now" className="mb-8">
              {counting || !state.totals ? 'Now' : 'Last frame'}
            </h2>
            <Now totals={state.totals} />
          </section>
        )}
      </div>

      {counting && (
        <details className="mt-10 border-t border-line pt-5">
          <summary className="cursor-pointer py-1 font-bold">Change the set-up</summary>
          <div className="mt-5">
            <SetUp session={session} state={state} />
          </div>
        </details>
      )}

      <MinuteChart minutes={state.minutes} />
      <ReadWithCare />
      <AboutSamples />
    </article>
  )
}

function Choose({ session, opening }: { session: ClassSession; opening: boolean }) {
  return (
    <div className="w-full max-w-lg">
      <p className="mb-5">
        <strong>Before you start:</strong> everyone in the picture should know about this and agree
        to it.
      </p>
      <div className="flex flex-wrap gap-4">
        <label
          className={`${MAIN} has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-ink`}
        >
          Open a video
          <input
            type="file"
            accept="video/*"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void session.openFile(file)
              // So the same file can be picked again.
              event.target.value = ''
            }}
          />
        </label>
        <button
          type="button"
          className={`${OTHER} disabled:opacity-60`}
          disabled={opening}
          onClick={() => {
            void session.openWebcam()
          }}
        >
          Use the webcam
        </button>
      </div>
      <h2 className="mt-8 mb-3 font-sans text-base font-bold">Try a sample</h2>
      <div className="flex flex-wrap gap-4">
        {SAMPLES.map((sample) => (
          <Button
            key={sample.name}
            look={OTHER}
            onClick={() => {
              void session.openSample(sample)
            }}
          >
            {sample.name}{' '}
            <span className="font-normal">({(sample.bytes / 1_000_000).toFixed(1)} MB)</span>
          </Button>
        ))}
      </div>
      <p className="mt-3 text-[0.95rem]">
        These are stock clips. The people in them have nothing to do with this project.{' '}
        <a href="#samples">About the clips</a>
      </p>
    </div>
  )
}

function Start({ session, state }: { session: ClassSession; state: State }) {
  const { download, phase } = state
  if (phase === 'loading') {
    const text = download
      ? `Reading the model files: ${megabytes(download.loaded)} of ${megabytes(download.total)} MB`
      : 'Starting the model'
    return (
      <div className="mt-8">
        <label htmlFor="download">{text}</label>
        <progress
          id="download"
          className="mt-2 block h-3 w-full max-w-md accent-ink"
          max={download?.total ?? 1}
          value={download?.loaded ?? 0}
        />
      </div>
    )
  }
  return (
    <div className="mt-8">
      <Button
        look={MAIN}
        onClick={() => {
          void session.start()
        }}
      >
        Start counting
      </Button>
      {!state.engine && (
        <p className="mt-3 text-[0.95rem]">
          The first time, this downloads the model: about 20 MB. The browser then keeps it.
        </p>
      )}
    </div>
  )
}

function ReadWithCare() {
  return (
    <section className="mt-16 grid gap-x-12 gap-y-5 border-t border-line pt-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <h2>Read these numbers with care</h2>
      <div className="space-y-4">
        <HandCheck />
        <p>
          <strong>Facing the front does not prove that a student understands.</strong> Turned away
          does not prove that they don’t.
        </p>
        <p>
          <strong>The total can be too low or too high.</strong> The model can miss heads that are
          small, hidden or in the dark. Choose Large room when students are far from the camera. It
          can also take something else for a head, such as a reflection in a window. A head that it
          misses is not counted, and it may not be blurred either.
        </p>
      </div>
    </section>
  )
}

function AboutSamples() {
  return (
    <section
      id="samples"
      className="mt-16 grid gap-x-12 gap-y-5 border-t border-line pt-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
    >
      <h2>About the sample clips</h2>
      <div className="space-y-4">
        <p>
          Both are stock clips from Pexels, used under the{' '}
          <a href="https://www.pexels.com/license/">Pexels License</a>. The people in them have
          nothing to do with this project, and they do not endorse it.
        </p>
        {SAMPLES.map(({ name, title, maker, page, changes, note }) => (
          <p key={name}>
            <strong>{name}.</strong> <a href={page}>{title}</a>, by {maker}. {changes} {note}
          </p>
        ))}
      </div>
    </section>
  )
}
