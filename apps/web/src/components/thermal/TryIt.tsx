import { useEffect, useEffectEvent, useRef, useState, type PointerEvent } from 'react'
import { useSearchParams } from 'react-router'
import { EngineError } from '../../engine/engine'
import type { EngineProblem } from '../../engine/problems'
import type { Answer, Picture } from '../../thermal/messages'
import { clearPart, SIZE, STYLES, TABLES, type Box, type Style } from '../../thermal/prepare'
import results from '../../thermal/results.json'
import {
  boxBetween,
  firstBox,
  LONGEST_SIDE,
  mostLikely,
  moveEdge,
  openPicture,
  THERMAL_SAMPLES,
  ThermalReader,
  type ThermalSample,
} from '../../thermal/thermal'
import { Button, MAIN, OTHER } from '../Button'
import { Bar, percent } from './Bar'

type Problem = EngineProblem | 'bad-picture' | 'no-sample'

const PROBLEMS: Record<Problem, [title: string, help: string]> = {
  'bad-picture': [
    'This picture can’t be used',
    `Choose a JPG, PNG, WebP or BMP file, at most ${String(LONGEST_SIDE)} pixels wide and high. Special camera files don’t work.`,
  ],
  'no-sample': [
    'The sample did not open',
    'Check the internet connection, then press the button again.',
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
    'Close other tabs and programs, or use a smaller picture.',
  ],
  stopped: ['The model stopped working', 'Try again. If it happens again, reload the page.'],
}

const STYLE_NAMES: Record<Style, string> = {
  iceblue: 'Ice blue',
  iron: 'Iron',
  rainbow: 'Rainbow',
  'red-hot': 'Red hot',
  'white-hot': 'White hot',
}

const EDGES: [keyof Box, string][] = [
  ['left', 'Left edge'],
  ['right', 'Right edge'],
  ['top', 'Top edge'],
  ['bottom', 'Bottom edge'],
]

/** The colours of a style, from cold to warm. */
const gradient = (style: Style) =>
  `linear-gradient(to right, ${[0, 32, 64, 96, 128, 160, 192, 224, 255]
    .map((at) => `rgb(${(TABLES[style][at] ?? []).join(' ')})`)
    .join(', ')})`

export function TryIt() {
  const [reader] = useState(() => new ThermalReader())
  const [picture, setPicture] = useState<Picture | null>(null)
  const [sample, setSample] = useState<ThermalSample | null>(null)
  const [style, setStyle] = useState<Style | null>(null)
  const [box, setBox] = useState<Box | null>(null)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [working, setWorking] = useState<string | null>(null)

  useEffect(
    () => () => {
      reader.close()
    },
    [reader],
  )

  const forget = () => {
    setPicture(null)
    setSample(null)
    setStyle(null)
    setBox(null)
    setAnswer(null)
    setProblem(null)
  }

  const open = async (file: Blob, from: ThermalSample | null) => {
    // Everything is locked meanwhile, so an answer can never belong to the picture before.
    setWorking('Opening the picture.')
    const opened = await openPicture(file)
    forget()
    setWorking(null)
    if (!opened) {
      setProblem('bad-picture')
      return
    }
    setPicture(opened)
    setSample(from)
    setStyle(from?.style ?? null)
    setBox(from?.box ?? firstBox(opened))
  }

  const openSample = async (from: ThermalSample) => {
    setWorking('Opening the picture.')
    const file = await fetch(from.url)
      .then((response) => (response.ok ? response.blob() : null))
      .catch(() => null)
    if (file) await open(file, from)
    else {
      setWorking(null)
      setProblem('no-sample')
    }
  }

  // A link can choose a sample, such as the one on the home page.
  const wanted = useSearchParams()[0].get('sample')
  const openWanted = useEffectEvent(() => {
    const from = THERMAL_SAMPLES.find(({ id }) => id === wanted)
    if (from) void openSample(from)
  })
  useEffect(() => {
    const soon = setTimeout(openWanted)
    return () => {
      clearTimeout(soon)
    }
  }, [wanted])

  const read = async () => {
    if (!picture || !style || !box) return
    setProblem(null)
    setAnswer(null)
    setWorking('Getting the model ready.')
    const onProgress = (loaded: number, total: number) => {
      setWorking(
        loaded < total
          ? `Downloading the model: ${percent(loaded / total)}`
          : 'Getting the model ready.',
      )
    }
    try {
      setAnswer(await reader.ask({ ...picture, style, box }, onProgress))
    } catch (error) {
      setProblem(error instanceof EngineError ? error.problem : 'stopped')
    }
    setWorking(null)
  }

  const change = (next: { style?: Style; box?: Box }) => {
    if (next.style) setStyle(next.style)
    if (next.box) setBox(next.box)
    // The old answer was about something else.
    setAnswer(null)
  }

  return (
    <section aria-labelledby="try" className="border-t border-line pt-10">
      <h2 id="try">Try it</h2>
      <p className="mt-4">
        Choose a picture from a thermal camera with one face, about 1 metre away. It is read inside
        this browser. It is never sent anywhere, and it is not saved. Only use a picture of someone
        who agrees to it.
      </p>

      <div className="mt-6 flex flex-wrap gap-4">
        <label
          className={`${MAIN} has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-ink ${working ? 'pointer-events-none opacity-60' : ''}`}
        >
          Choose a thermal picture
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={working !== null}
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void open(file, null)
              // So the same file can be picked again.
              event.target.value = ''
            }}
          />
        </label>
        {THERMAL_SAMPLES.map((one) => (
          <Button
            key={one.name}
            look={OTHER}
            disabled={working !== null}
            onClick={() => {
              void openSample(one)
            }}
          >
            {`Sample: ${one.name}`}
          </Button>
        ))}
      </div>
      <p className="mt-3 text-[0.95rem]">
        No thermal camera? The samples are two self-portraits from Wikimedia Commons, with{' '}
        <a href="#credits">credits below</a>. They come from other cameras, and nobody knows which
        emotion is right, so they show how the page works and not how good it is.
      </p>

      {problem && (
        <div role="alert" className="mt-6 border-l-3 border-ink pl-5">
          <strong className="block text-xl">{PROBLEMS[problem][0]}</strong>
          <p>{PROBLEMS[problem][1]}</p>
        </div>
      )}

      {picture && box && (
        <div className="mt-8 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,6fr)]">
          <div>
            <BoxPicture
              picture={picture}
              box={box}
              name={sample?.name ?? 'Your thermal picture'}
              onChange={(next) => {
                if (!working) change({ box: next })
              }}
            />
            <p className="mt-3 text-[0.95rem]">
              Drag a box around the head: from the top of the hair to the chin, with a little space
              at both sides. Or move its edges here.
            </p>
            <div className="mt-2 grid max-w-md grid-cols-2 gap-x-6 gap-y-2">
              {EDGES.map(([edge, name]) => {
                const across = edge === 'left' || edge === 'right'
                const clear = clearPart(picture)
                return (
                  <label key={edge} className="text-[0.95rem]">
                    {name}
                    <input
                      type="range"
                      min={across ? clear.left : clear.top}
                      max={across ? clear.right : clear.bottom}
                      value={box[edge]}
                      aria-valuetext={`${String(box[edge])} pixels`}
                      disabled={working !== null}
                      className="block h-8 w-full accent-ink"
                      onChange={(event) => {
                        change({ box: moveEdge(box, edge, event.target.valueAsNumber) })
                      }}
                    />
                  </label>
                )
              })}
            </div>
          </div>

          <div>
            <fieldset disabled={working !== null}>
              <legend className="font-bold">Which colours does the picture use?</legend>
              <p className="mb-2 text-[0.95rem]">
                From cold on the left to warm on the right. Other colours don’t work.
              </p>
              <div className="max-w-md border-2 border-ink">
                {STYLES.map((one) => (
                  <label
                    key={one}
                    className="flex cursor-pointer items-center gap-4 px-3 py-2 has-checked:bg-ink has-checked:text-ground has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-ink"
                  >
                    <input
                      type="radio"
                      name="style"
                      className="sr-only"
                      checked={style === one}
                      onChange={() => {
                        change({ style: one })
                      }}
                    />
                    <span className="w-24 shrink-0 font-bold">{STYLE_NAMES[one]}</span>
                    <span
                      aria-hidden="true"
                      className="h-5 grow border border-line"
                      style={{ background: gradient(one) }}
                    />
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="mt-6 flex flex-wrap gap-4">
              <Button
                look={MAIN}
                disabled={!style || working !== null}
                onClick={() => {
                  void read()
                }}
              >
                Read the picture
              </Button>
              <Button look={OTHER} disabled={working !== null} onClick={forget}>
                Remove it
              </Button>
            </div>
            <div aria-live="polite" className="mt-6">
              {working && <p>{working}</p>}
              {!style && <p>First choose the colours.</p>}
              {answer && <Result answer={answer} />}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

/** The picture with the head box on top. Drag to draw a new box. */
function BoxPicture({
  picture,
  box,
  name,
  onChange,
}: {
  picture: Picture
  box: Box
  name: string
  onChange: (box: Box) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const from = useRef<{ x: number; y: number } | null>(null)
  const { width, height, rgba } = picture

  useEffect(() => {
    const image = new ImageData(new Uint8ClampedArray(rgba), width, height)
    canvas.current?.getContext('2d')?.putImageData(image, 0, 0)
  }, [rgba, width, height])

  const pointOf = (event: PointerEvent) => {
    const edges = event.currentTarget.getBoundingClientRect()
    return {
      x: ((event.clientX - edges.left) / edges.width) * width,
      y: ((event.clientY - edges.top) / edges.height) * height,
    }
  }
  const drag = (event: PointerEvent) => {
    const drawn = from.current && boxBetween(from.current, pointOf(event), picture)
    if (drawn) onChange(drawn)
  }

  return (
    <div
      data-testid="picture"
      className="relative mx-auto cursor-crosshair touch-none overflow-hidden lg:mx-0"
      // As wide as fits, but never so tall that a phone can't scroll past it.
      style={{ maxWidth: `calc(65vh * ${String(width / height)})` }}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        from.current = pointOf(event)
      }}
      onPointerMove={drag}
      onPointerUp={(event) => {
        drag(event)
        from.current = null
      }}
      onPointerCancel={() => {
        from.current = null
      }}
    >
      <canvas
        ref={canvas}
        width={width}
        height={height}
        role="img"
        aria-label={name}
        className="block w-full"
      />
      {/* The huge shadow makes everything outside the box darker. */}
      <div
        className="absolute border-2 border-dashed border-ink shadow-[0_0_0_200vmax_rgb(12_10_26/0.65)]"
        style={{
          left: percentOf(box.left, width),
          top: percentOf(box.top, height),
          width: percentOf(box.right - box.left, width),
          height: percentOf(box.bottom - box.top, height),
        }}
      />
    </div>
  )
}

const percentOf = (part: number, whole: number) => `${String((part / whole) * 100)}%`

function Result({ answer: { square, scores } }: { answer: Answer }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const likely = mostLikely(scores)

  useEffect(() => {
    const image = new ImageData(SIZE, SIZE)
    square.forEach((grey, i) => {
      image.data.set([grey, grey, grey, 255], i * 4)
    })
    canvas.current?.getContext('2d')?.putImageData(image, 0, 0)
  }, [square])

  return (
    <>
      <p className="font-display text-4xl leading-none font-extrabold" data-testid="likely">
        {likely ? `Most likely ${likely}` : 'Not sure'}
      </p>
      <p className="mt-3">
        {likely
          ? 'This is a guess about a picture, not a fact about a person.'
          : `The highest score is under ${percent(results.not_sure.limit)}, so the page names no emotion.`}
      </p>
      <div className="mt-5 flex flex-wrap items-start gap-6">
        <figure>
          <canvas
            ref={canvas}
            width={SIZE}
            height={SIZE}
            role="img"
            aria-label="What the model sees: the head in grey, where brighter is warmer"
            className="block size-36"
          />
          <figcaption className="mt-2 text-sm">What the model sees</figcaption>
        </figure>
        <ul className="min-w-56 grow space-y-2" aria-label="The five scores">
          {results.emotions.map((emotion, i) => (
            <li
              key={emotion}
              className="grid grid-cols-[4.5rem_minmax(0,1fr)_3rem] items-center gap-2"
            >
              <span className="capitalize">{emotion}</span>
              <Bar share={scores[i] ?? 0} />
              <span className="text-right tabular-nums" data-testid={`score-${emotion}`}>
                {percent(scores[i] ?? 0)}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-4 text-[0.95rem]">
        The five scores always add up to about 100%, also for a picture without a face. They don’t
        say how likely it is that the model is right.
      </p>
    </>
  )
}
