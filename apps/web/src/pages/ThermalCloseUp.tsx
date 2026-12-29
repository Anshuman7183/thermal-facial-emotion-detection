import { PlannedPage, Points } from '../components/PlannedPage'

export function ThermalCloseUp() {
  return (
    <PlannedPage
      title="Thermal close-up"
      stage="Stage 6"
      summary="This page will read the emotion on one face from its heat pattern, about 1 metre from a thermal camera."
    >
      <Points
        title="What it will do"
        points={[
          'Take a thermal picture of one face and name the emotion the model thinks is most likely.',
          'Run the model inside your browser, so the picture is never uploaded.',
          'Show the model’s score next to the score for always guessing the most common answer.',
        ]}
      />
      <Points
        title="What has to happen first"
        points={[
          'Stage 5 trains the model and tests it on people it has never seen.',
          'There is no score to show until then, so this page shows none.',
          'Stage 7 adds confusion, but only if the model beats guessing on unseen people.',
        ]}
      />
    </PlannedPage>
  )
}
