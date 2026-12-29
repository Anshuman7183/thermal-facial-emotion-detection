import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import type { ClassSession, State } from '../../engine/session'
import { SMALLEST_AREA } from './SetUp'

interface Point {
  x: number
  y: number
}

/** The video picture, with the counting area on top. Drag to draw a new area. */
export function Picture({
  session,
  state,
  children,
}: {
  session: ClassSession
  state: State
  /** Shown instead of the picture while nothing is open. */
  children: ReactNode
}) {
  const from = useRef<Point | null>(null)
  const screen = useRef<HTMLCanvasElement>(null)
  const { area } = state
  const open = !['choose', 'opening'].includes(state.phase)

  useEffect(() => {
    session.showOn(screen.current)
    return () => {
      session.showOn(null)
    }
  }, [session])

  const pointOf = (event: PointerEvent): Point => {
    const box = event.currentTarget.getBoundingClientRect()
    const inside = (value: number) => Math.min(1, Math.max(0, value))
    return {
      x: inside((event.clientX - box.left) / box.width),
      y: inside((event.clientY - box.top) / box.height),
    }
  }

  const drag = (event: PointerEvent) => {
    if (!from.current) return
    const [a, b] = [from.current, pointOf(event)]
    const drawn = {
      left: Math.min(a.x, b.x),
      right: Math.max(a.x, b.x),
      top: Math.min(a.y, b.y),
      bottom: Math.max(a.y, b.y),
    }
    // A tap is not a box.
    if (drawn.right - drawn.left < SMALLEST_AREA || drawn.bottom - drawn.top < SMALLEST_AREA) return
    session.setArea(drawn)
  }

  return (
    <div className="border-2 border-line">
      {!open && <div className="grid min-h-72 place-items-center p-5 lg:min-h-112">{children}</div>}
      <div className={open ? 'relative overflow-hidden' : 'hidden'}>
        <canvas
          ref={screen}
          role="img"
          aria-label={
            state.blur ? 'The class, with the heads blurred' : 'The class, with the blur turned off'
          }
          className="block w-full"
        />
        {area && (
          <div
            data-testid="area"
            className="absolute inset-0 cursor-crosshair touch-none"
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
            {/* The huge shadow makes everything outside the box darker. */}
            <div
              className="absolute border-2 border-dashed border-ink shadow-[0_0_0_200vmax_rgb(12_10_26/0.65)]"
              style={{
                left: `${String(area.left * 100)}%`,
                top: `${String(area.top * 100)}%`,
                width: `${String((area.right - area.left) * 100)}%`,
                height: `${String((area.bottom - area.top) * 100)}%`,
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
}
