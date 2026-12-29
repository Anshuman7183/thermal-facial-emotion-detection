/** How many pixels a face gets at a distance. This is the maths behind the home page demo. */

export interface Camera {
  name: string
  /** Pixels across the whole picture. */
  pixelsWide: number
  /** How wide the camera sees, in degrees from the left edge to the right edge. */
  viewDegrees: number
}

export const FACE_WIDTH_METRES = 0.15
export const MIN_DISTANCE = 1
export const MAX_DISTANCE = 8

export const CAMERAS = {
  thermal: { name: 'Thermal', pixelsWide: 256, viewDegrees: 40 },
  normal: { name: '4K normal', pixelsWide: 3840, viewDegrees: 70 },
} as const satisfies Record<string, Camera>

export type CameraId = keyof typeof CAMERAS

export function facePixels(camera: Camera, distanceMetres: number): number {
  const halfView = ((camera.viewDegrees / 2) * Math.PI) / 180
  const sceneWidthMetres = 2 * distanceMetres * Math.tan(halfView)
  return (camera.pixelsWide * FACE_WIDTH_METRES) / sceneWidthMetres
}
