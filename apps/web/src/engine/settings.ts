/**
 * Every threshold of the class view, in one place.
 *
 * They are starting values. They are not tuned, and nobody has checked them against a hand count
 * yet. Stage 2B does that.
 */

/** A head counts when the model is at least this sure of it. */
export const HEAD_SCORE = 0.35
/** A face backs up a "facing the camera" direction when the model is at least this sure of it. */
export const FACE_SCORE = 0.35
/** A direction below this is "can't tell". */
export const DIRECTION_SCORE = 0.3
/** How much a direction box must overlap a head box to belong to it. */
export const DIRECTION_OVERLAP = 0.6
/** Two boxes of the same kind that overlap more than this are the same thing seen twice. */
export const SAME_BOX_OVERLAP = 0.5
/** A head turned at most this many steps of 45 degrees away from the board is facing the front. */
export const FRONT_STEPS = 1

/** Anything that might be a head is blurred, even when the model is too unsure to count it. */
export const BLUR_SCORE = 0.15

/** Large class: the left and the right part each cover this much of the width. */
export const PART_WIDTH = 0.54
/** A box this close to the inner edge of a part was probably cut in half, in model pixels. */
export const CUT_MARGIN = 2

/** Read one frame every 2 seconds, or slower when the computer can't keep up. */
export const READ_EVERY = 2_000
