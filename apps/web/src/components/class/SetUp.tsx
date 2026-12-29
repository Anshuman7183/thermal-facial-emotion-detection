import type { Area, ClassSize } from '../../engine/boxes'
import type { ClassSession, State } from '../../engine/session'
import { RoomPlan } from './RoomPlan'

const SIZES: [ClassSize, string, string][] = [
  ['small', 'Small class', 'One look at each frame. The fastest.'],
  ['large', 'Large class', 'Three looks. Finds more of the small heads at the back.'],
  ['room', 'Large room', 'Seven looks. Slower, for students who are far from the camera.'],
]

const FIRST_AREA: Area = { left: 0.1, top: 0.1, right: 0.9, bottom: 0.9 }

/** The smallest counting area, as a share of the picture. */
export const SMALLEST_AREA = 0.05

const EDGES: [keyof Area, string, keyof Area][] = [
  ['left', 'Left edge', 'right'],
  ['right', 'Right edge', 'left'],
  ['top', 'Top edge', 'bottom'],
  ['bottom', 'Bottom edge', 'top'],
]

/** Moves one edge, and keeps it on its own side of the opposite edge. */
export function moveEdge(area: Area, edge: keyof Area, to: number, opposite: keyof Area): Area {
  const isFirst = edge === 'left' || edge === 'top'
  const limit = area[opposite] + (isFirst ? -SMALLEST_AREA : SMALLEST_AREA)
  return { ...area, [edge]: isFirst ? Math.min(to, limit) : Math.max(to, limit) }
}

export function SetUp({ session, state }: { session: ClassSession; state: State }) {
  const { area } = state
  return (
    <div className="space-y-7">
      <RoomPlan
        place={state.place}
        onChange={(place) => {
          session.setPlace(place)
        }}
      />

      <fieldset>
        <legend className="mb-2 font-bold">How big is the class?</legend>
        <div className="max-w-md border-2 border-ink">
          {SIZES.map(([size, name, text]) => (
            <label
              key={size}
              className="block cursor-pointer px-3 py-2 leading-snug has-checked:bg-ink has-checked:text-ground has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-ink"
            >
              <input
                type="radio"
                name="size"
                className="sr-only"
                checked={state.size === size}
                onChange={() => {
                  session.setSize(size)
                }}
              />
              <span className="block font-bold">{name}</span>
              <span className="block text-sm">{text}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="font-bold">Leave something out?</legend>
        <label className="mt-1 flex cursor-pointer items-center gap-2 py-1">
          <input
            type="checkbox"
            className="size-5 accent-ink"
            checked={area !== null}
            onChange={(event) => {
              session.setArea(event.target.checked ? FIRST_AREA : null)
            }}
          />
          Count only inside a box
        </label>
        {area && (
          <>
            <p className="text-[0.95rem]">
              Drag on the picture to draw the box, or move its edges here. Use it to leave out the
              teacher, a doorway or a window into another room.
            </p>
            <div className="mt-2 grid max-w-md grid-cols-2 gap-x-6 gap-y-2">
              {EDGES.map(([edge, name, opposite]) => (
                <label key={edge} className="text-[0.95rem]">
                  {name}
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(area[edge] * 100)}
                    aria-valuetext={`${String(Math.round(area[edge] * 100))} percent`}
                    className="block h-8 w-full accent-ink"
                    onChange={(event) => {
                      const to = event.target.valueAsNumber / 100
                      session.setArea(moveEdge(area, edge, to, opposite))
                    }}
                  />
                </label>
              ))}
            </div>
          </>
        )}
      </fieldset>
    </div>
  )
}
