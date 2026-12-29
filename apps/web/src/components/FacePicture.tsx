import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../lib/hooks'
import { drawShot, VIEW_HEIGHT_METRES, type PictureKind } from '../lib/sensor'
import { FACE_WIDTH_METRES } from '../lib/distance'

/** Low-cost thermal cameras are slow too, and a low rate is kind to batteries. */
const FRAME_MS = 1000 / 12

interface Props {
  kind: PictureKind
  facePixels: number
  still: boolean
  label: string
}

export function FacePicture({ kind, facePixels, still, label }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const moves = !useReducedMotion() && !still

  // Follow the size on the page.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const observer = new ResizeObserver(() => {
      setSize({ width: canvas.clientWidth, height: canvas.clientHeight })
    })
    observer.observe(canvas)
    return () => {
      observer.disconnect()
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || size.width === 0) return
    canvas.width = size.width
    canvas.height = size.height
    const small = document.createElement('canvas')

    const draw = (seconds: number) => {
      // A few millimetres of slow sway, like a person sitting still.
      const moveX = moves ? 0.006 * Math.sin(seconds * 0.9) : 0
      const moveY = moves ? 0.003 * Math.sin(seconds * 1.7) : 0
      drawShot(canvas, small, { kind, facePixels, moveX, moveY })
    }

    draw(performance.now() / 1000)
    if (!moves) return

    let request = 0
    let last = 0
    const loop = (now: number) => {
      if (now - last >= FRAME_MS) {
        last = now
        draw(now / 1000)
      }
      request = requestAnimationFrame(loop)
    }
    // Only animate while the picture is on the screen.
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(request)
      if (entry?.isIntersecting) request = requestAnimationFrame(loop)
    })
    observer.observe(canvas)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(request)
    }
  }, [kind, facePixels, moves, size])

  const faceShare = (100 * FACE_WIDTH_METRES) / VIEW_HEIGHT_METRES
  return (
    <div className="mb-8 @container-[size] relative h-72 lg:h-[clamp(20rem,46vh,34rem)]">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={label}
        className="block size-full [image-rendering:pixelated]"
      />
      {/* Marks the 15 cm width of the face, like a line on a technical drawing. */}
      <div
        aria-hidden="true"
        className="absolute top-full left-1/2 mt-2 -translate-x-1/2 border-x-2 border-ink"
        style={{ width: `${faceShare.toFixed(2)}cqh` }}
      >
        <div className="mx-1 my-2 h-0.5 bg-ink" />
      </div>
    </div>
  )
}
