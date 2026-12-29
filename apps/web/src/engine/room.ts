/**
 * Where the camera stands, and what "facing the board" then looks like in the picture.
 *
 * The model gives a head direction as seen from the camera: step 0 faces the camera, and each step
 * is 45 degrees further to the person's own right. The board can be in any of those directions.
 */

/** Clockwise on a plan seen from above, with the board at the top. */
export const PLACES = [
  'At the board',
  'Front right corner',
  'Right wall',
  'Back right corner',
  'Back wall',
  'Back left corner',
  'Left wall',
  'Front left corner',
] as const

export const STEPS = PLACES.length

/**
 * The step on the ring that means "facing the board", for a camera at this place.
 * A camera on the students' right sees them turned to their own left, so the ring runs backwards.
 */
export function boardStep(place: number): number {
  return (STEPS - place) % STEPS
}

/** How many steps of 45 degrees lie between two directions, the short way round. */
export function stepsApart(a: number, b: number): number {
  const steps = Math.abs(a - b) % STEPS
  return Math.min(steps, STEPS - steps)
}
