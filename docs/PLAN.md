# Plan

Each stage ends with passing tests, a short report and a stop. Only one stage is built at a time.

| Stage | What gets built |
| --- | --- |
| 1 | Repo, basic site, API, database, live links |
| 2 | Class view: heads and head direction from a video or webcam |
| 2B | A "looking down" model that we train ourselves, and a test of every group against marks made by hand. Built and tested. The model did not pass, so the page has no such group |
| 3 | Teacher screen: a report of one lesson, as class totals. Built together with stage 4 |
| 4 | Sign-in and saved lessons |
| 5 | A thermal emotion model that we train ourselves, tested on people it has never seen. It passed its rule. Stage 5B made it better: 53% right, and guessing gets 21% |
| 6 | Thermal close-up page. Built together with stage 5 |
| 8 | Full testing, README and launch of version 1.0 |

## Later

- **Confusion** (it was stage 7), only if a model beats guessing on unseen people.
- **"Looking down" in the class view.** Our first model found 57% of the lowered heads in new classrooms, and the rule asked for 65%. It needs training pictures from more rooms.

## The two parts

1. **Class view, normal camera.** From a video or webcam, it finds the heads and works out how many are facing the front, turned away, or can't be told. It shows class totals for each minute. It can't recognise looking down: the model we trained for it in Stage 2B did not pass its test.
2. **Thermal close-up.** For one face about 1 metre from a thermal camera, a separate model guesses an acted emotion from the heat pattern. It was right for 53% of the pictures of people it had never seen.

Two cameras are needed because of distance. A low-cost thermal camera (256 pixels wide, assumed 40 degree view) sees a 15 cm wide face as about 53 pixels at 1 metre, but only about 7 pixels at 8 metres.

## Architecture

- **Web:** React, TypeScript, Vite and Tailwind in `apps/web`, on Vercel Hobby. A single-page app.
- **Models:** run inside the visitor's browser, in a Web Worker with ONNX Runtime. They use the graphics card (WebGPU) when there is one, and WebAssembly when there isn't. Video is never uploaded, and the server never sees an image.
- **API:** Python FastAPI in `services/api`, on Render's free plan. The site reaches it at `/api`, on its own address. It sleeps after 15 quiet minutes and takes about a minute to wake. The class view, the report and the thermal page must work while it is asleep.
- **Database:** Neon Postgres, free plan. It holds accounts and class totals of saved lessons, and nothing about one student.
- **Training:** in `training/`. Both small models, "looking down" and thermal emotion, were trained on Anshuman's laptop.
