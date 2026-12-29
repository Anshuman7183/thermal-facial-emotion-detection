import { PLACES } from '../../engine/room'

/** Where each place sits on the plan, in percent, clockwise from the board. */
const SPOTS = [
  [50, 16],
  [92, 8],
  [92, 50],
  [92, 92],
  [50, 92],
  [8, 92],
  [8, 50],
  [8, 8],
] as const

const DESKS = Array.from({ length: 12 }, (_, i) => i)

/** A small plan of the room, seen from above. The teacher picks the place of the camera. */
export function RoomPlan({
  place,
  onChange,
}: {
  place: number
  onChange: (place: number) => void
}) {
  return (
    <fieldset>
      <legend className="font-bold">Where is the camera?</legend>
      <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="relative h-44 w-60 shrink-0 border-2 border-line">
          <span
            aria-hidden="true"
            className="absolute inset-x-[28%] top-0 bg-ink text-center text-xs leading-4 font-bold text-ground"
          >
            Board
          </span>
          <div
            aria-hidden="true"
            className="absolute inset-x-[24%] top-[36%] bottom-[24%] grid grid-cols-4 place-items-center"
          >
            {DESKS.map((desk) => (
              <span key={desk} className="size-2 rounded-full bg-line" />
            ))}
          </div>
          {PLACES.map((name, i) => {
            const [x, y] = SPOTS[i] ?? [0, 0]
            return (
              <label
                key={name}
                style={{ left: `${String(x)}%`, top: `${String(y)}%` }}
                className="absolute grid size-10 -translate-1/2 cursor-pointer place-items-center rounded-full has-focus-visible:outline-3 has-focus-visible:outline-ink"
              >
                <input
                  type="radio"
                  name="place"
                  className="peer sr-only"
                  checked={place === i}
                  onChange={() => {
                    onChange(i)
                  }}
                />
                <span className="sr-only">{name}</span>
                <span
                  aria-hidden="true"
                  className="size-4 rounded-full border-2 border-ink bg-ground peer-checked:size-6 peer-checked:bg-ink"
                />
              </label>
            )
          })}
        </div>
        <p className="max-w-52 text-[0.95rem] leading-snug">
          <strong className="block">{PLACES[place]}</strong>
          The room is seen from above. Left and right are as the students see them, facing the
          board.
        </p>
      </div>
    </fieldset>
  )
}
