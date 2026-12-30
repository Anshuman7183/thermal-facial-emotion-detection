/** Our own test of the counts. */
export const RESULTS =
  'https://github.com/Anshuman7183/thermal-facial-emotion-detection/blob/main/docs/RESULTS.md#class-view-is-it-right'

/** What the test against marks made by hand showed. The numbers are from docs/RESULTS.md. */
export function HandCheck() {
  return (
    <>
      <p>
        <strong>The class view counts too many heads as facing the front.</strong> We compared it
        with marks made by hand on 423 heads, in still pictures from 12 school classroom videos in
        China. It got 93% of the heads that face the front, but only 33% of the turned ones. Other
        rooms can be different. <a href={RESULTS}>See the full results</a>.
      </p>
      <p>
        <strong>There is no group for looking down.</strong> A student who looks down is mostly
        counted as facing the front.
      </p>
    </>
  )
}
