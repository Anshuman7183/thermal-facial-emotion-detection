import { useState, type CSSProperties } from 'react'
import { CAMERAS, facePixels, MAX_DISTANCE, MIN_DISTANCE, type CameraId } from '../lib/distance'
import { THERMAL_GRADIENT } from '../lib/face'
import { FacePicture } from './FacePicture'

const CAMERA_IDS: CameraId[] = ['thermal', 'normal']
const METRES = Array.from({ length: MAX_DISTANCE - MIN_DISTANCE + 1 }, (_, i) => MIN_DISTANCE + i)

export function DistanceDemo() {
  const [distance, setDistance] = useState(MIN_DISTANCE)
  const [cameraId, setCameraId] = useState<CameraId>('thermal')
  const [still, setStill] = useState(false)

  const pixels = facePixels(CAMERAS[cameraId], distance)
  const pixelText = pixels.toFixed(1)
  const metreText = distance.toFixed(1)
  const picture = cameraId === 'thermal' ? 'Heat picture' : 'Normal camera picture'

  return (
    <section aria-label="Distance demo" className="contents">
      <div className="bleed lg:col-start-2 lg:row-span-2 lg:row-start-2">
        <FacePicture
          kind={cameraId === 'thermal' ? 'heat' : 'light'}
          facePixels={pixels}
          still={still}
          label={`${picture} of a drawn face, ${pixelText} pixels wide`}
        />
      </div>

      {/* On a phone the slider sits right under the picture, so both stay in view. */}
      <div className="lg:col-span-2 lg:row-start-4">
        <label htmlFor="distance" className="font-bold">
          Distance from the camera, in metres
        </label>
        <div className="ruler mt-1">
          <input
            id="distance"
            type="range"
            min={MIN_DISTANCE}
            max={MAX_DISTANCE}
            step={0.1}
            value={distance}
            aria-valuetext={`${metreText} metres, ${pixelText} pixels across the face`}
            onChange={(event) => {
              setDistance(event.target.valueAsNumber)
            }}
          />
          {METRES.map((metre) => (
            <span
              key={metre}
              aria-hidden="true"
              className="ruler-mark"
              style={
                {
                  '--at': (metre - MIN_DISTANCE) / (MAX_DISTANCE - MIN_DISTANCE),
                } as CSSProperties
              }
            >
              {metre}
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-6 lg:col-start-1 lg:row-start-3 lg:self-end">
        <p className="flex items-end gap-4">
          <span
            data-testid="pixels"
            className="min-w-[2.6ch] font-display text-[clamp(5.5rem,4rem+6vw,10rem)] leading-[0.75] font-black tabular-nums"
          >
            {pixelText}
          </span>
          <span className="leading-tight">
            pixels across the face
            <br />
            at <span data-testid="metres">{metreText}</span> metres
          </span>
        </p>

        <fieldset>
          <legend className="mb-2">Camera</legend>
          <div className="grid max-w-md grid-cols-2 border-2 border-ink">
            {CAMERA_IDS.map((id) => (
              <label
                key={id}
                className="cursor-pointer px-3 py-2 leading-snug has-checked:bg-ink has-checked:text-ground has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-ink"
              >
                <input
                  type="radio"
                  name="camera"
                  className="sr-only"
                  checked={cameraId === id}
                  onChange={() => {
                    setCameraId(id)
                  }}
                />
                <span className="block font-bold">{CAMERAS[id].name}</span>
                <span className="block text-sm">
                  {CAMERAS[id].pixelsWide} pixels wide, {CAMERAS[id].viewDegrees}° view
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-x-12 gap-y-5 text-[0.95rem] lg:col-span-2">
        <p className="max-w-[72ch]">
          <strong>What this assumes:</strong> a face 15 cm wide, in the middle of a sharp picture,
          looking straight at the camera. Pixels = picture width × 0.15 ÷ (2 × distance × tan(half
          the view angle)). The face is drawn from simple maths shapes. It is not a real person or a
          real recording.
        </p>
        <div className="flex flex-col gap-3">
          <div className={cameraId === 'thermal' ? '' : 'invisible'}>
            <div aria-hidden="true" className="h-3 w-56" style={{ background: THERMAL_GRADIENT }} />
            <div className="flex w-56 justify-between">
              <span>cooler</span>
              <span>warmer</span>
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2 py-1">
            <input
              type="checkbox"
              className="size-5 accent-ink"
              checked={still}
              onChange={(event) => {
                setStill(event.target.checked)
              }}
            />
            Hold the face still
          </label>
        </div>
      </div>
    </section>
  )
}
