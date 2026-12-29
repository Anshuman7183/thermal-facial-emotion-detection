# Plan

Each stage ends with passing tests, a short report and a stop. Only one stage is built at a time.

| Stage | What gets built |
| --- | --- |
| 1 | Repo, basic site, API, database, live links |
| 2 | Class view: faces and head direction from a video or webcam |
| 3 | Teacher screen: class totals over time |
| 4 | Sign-in and saved lessons |
| 5 | Thermal training notebook, tested on people the model has never seen |
| 6 | Thermal close-up page |
| 7 | Confusion, only if it beats guessing on unseen people |
| 8 | Full testing, README and launch |

## The two parts

1. **Class view, normal camera.** From a video or webcam, it finds the faces and works out who is facing the front, looking down or turned away. It shows class totals for each minute.
2. **Thermal close-up.** For one face about 1 metre from a thermal camera, a separate model reads the emotion from the heat pattern.

Two cameras are needed because of distance. A low-cost thermal camera (256 pixels wide, assumed 40 degree view) sees a 15 cm wide face as about 53 pixels at 1 metre, but only about 7 pixels at 8 metres.

## Architecture

- **Web:** React, TypeScript, Vite and Tailwind in `apps/web`, on Vercel Hobby. A single-page app.
- **Models:** run inside the visitor's browser, from Stage 2. Video is never uploaded, and the server never sees an image.
- **API:** Python FastAPI in `services/api`, on Render's free plan. It sleeps after 15 quiet minutes and takes about a minute to wake. The class view and the thermal page must work while it is asleep.
- **Database:** Neon Postgres, free plan. It holds lesson totals only.
- **Training:** free Google Colab or Kaggle notebooks, from Stage 5, in `training/`.
