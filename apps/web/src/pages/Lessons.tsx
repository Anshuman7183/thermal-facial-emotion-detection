import { PlannedPage, Points } from '../components/PlannedPage'

export function Lessons() {
  return (
    <PlannedPage
      title="Lessons"
      stage="Stage 4"
      summary="This page will let a teacher sign in, save a lesson and open it again later."
    >
      <Points
        title="What it will save"
        points={[
          'The lesson’s title, start time and length, and if it came from a sample, a video or a webcam.',
          'For each minute: how many faces were found, and how many were facing the front, looking down, turned away or unclear.',
        ]}
      />
      <Points
        title="What it won’t save"
        points={[
          'No video, pictures or face measurements.',
          'No names, labels or scores for one student.',
          'Nothing at all today. Saving is switched off until sign-in exists.',
        ]}
      />
    </PlannedPage>
  )
}
