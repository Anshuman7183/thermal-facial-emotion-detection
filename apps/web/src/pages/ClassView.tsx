import { PlannedPage, Points } from '../components/PlannedPage'

export function ClassView() {
  return (
    <PlannedPage
      title="Class view"
      stage="Stage 2"
      summary="This page will use a video or a webcam to show how a whole class is following a lesson."
    >
      <Points
        title="What it will do"
        points={[
          'Find the faces in the picture, for a class of up to 50 students.',
          'Work out who is facing the front, looking down or turned away. If it can’t tell, it will say “unclear”.',
          'Show the class totals for each minute. The screen for the teacher comes in Stage 3.',
        ]}
      />
      <Points
        title="What it won’t do"
        points={[
          'It won’t show or save anything about one student.',
          'It won’t send the video anywhere. All the work will happen inside your browser.',
          'It won’t read emotions. Head direction is all it uses.',
        ]}
      />
    </PlannedPage>
  )
}
