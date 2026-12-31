import check from '../engine/hand-check.json'
import { percent } from './thermal/Bar'

/** Our own test of the counts. */
export const RESULTS =
  'https://github.com/Anshuman7183/thermal-facial-emotion-detection/blob/main/docs/RESULTS.md#class-view-is-it-right'

/** What the test against marks made by hand showed. The numbers are from training/looking-down. */
export function HandCheck() {
  return (
    <>
      <p>
        <strong>The class view counts too many heads as facing the front.</strong> We compared it
        with marks made by hand on {check.heads} heads, in still pictures from {check.videos} school
        classroom videos in China. It got {percent(check.class_view.front_counted_as_front)} of the
        heads that face the front, but only {percent(check.class_view.turned_counted_as_turned)} of
        the turned ones. Other rooms can be different. <a href={RESULTS}>See the full results</a>.
      </p>
      <p>
        <strong>There is no group for looking down.</strong> A student who looks down is mostly
        counted as facing the front.
      </p>
    </>
  )
}
