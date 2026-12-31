# Progress

Last updated: 31 December 2026

**Stage 2 is done and live.** [Pull request 1](https://github.com/Anshuman7183/thermal-facial-emotion-detection/pull/1) was merged into `main` on 30 December 2026.

**Stage 2B, looking down, is done and live,** in [pull request 2](https://github.com/Anshuman7183/thermal-facial-emotion-detection/pull/2). The model did not pass its test, so the class view page has no "looking down" group.

**Stages 3 and 4, the teacher screen, sign-in and saved lessons, are done and live,** in [pull request 3](https://github.com/Anshuman7183/thermal-facial-emotion-detection/pull/3).

**Stages 5 and 6, the thermal emotion model and its page, are done,** in [pull request 4](https://github.com/Anshuman7183/thermal-facial-emotion-detection/pull/4). The model passed its rule.

**Stage 5B, a better thermal model, is done,** in [pull request 5](https://github.com/Anshuman7183/thermal-facial-emotion-detection/pull/5). It passed the rule and replaced the first model.

**Stage 8, the launch of version 1.0,** is in [pull request 6](https://github.com/Anshuman7183/thermal-facial-emotion-detection/pull/6). The checks made after its merge (the live site, Lighthouse and a second 10-minute lesson) are in the notes of [release v1.0.0](https://github.com/Anshuman7183/thermal-facial-emotion-detection/releases/tag/v1.0.0).

## Stage 8: the launch

- A. Home page with one sentence, two buttons that open a sample, three facts with their proof, and the distance demo. Each page has its own title and description, and shared links show a picture of our drawn face.
- B. The rough tests are off the site and out of the results file. They stay in the training README, marked as rough.
- C. The README is new, and a test compares its scores with the results files. The class view scores now come from a file too.
- D. `VITE_API_URL` is deleted in Vercel. Nothing used it any more.
- E. Packages checked on 31 December 2026: none of the website or the API has a known problem. Pillow 13.0.0, used only for training, has one in ImageMath (GHSA-rr9w-vmjp-9cg9) without a fix. We never use that part.
- F. A thermal model with **3 emotions**, trained with 112 people of the Tufts Face Database and the 10 of before. The plan was pushed in commit `ecbb33b`, before the run. On people it had never seen: **76% right** (72 to 80%), and guessing gets 34%. Mendeley alone 70%, Tufts alone 76%. Without the face 34%, the same as guessing. The rule was passed, so this model replaced the one with 5 emotions. The unchanged "Not sure" rule gives a limit that three scores never go under, so the page always names an emotion.
- G. Firefox and WebKit, the engine of Safari, run a short set in CI: every page, two class clips and one thermal sample. This found a real bug: in WebKit the class view showed 0 heads, because WebKit gives no picture of a video outside the page. It is fixed, and a browser that gives no picture now gets a clear message.
- H. A lesson of a little over 10 real minutes, on the laptop in Chrome with `scripts/long-lesson.ts`: 135 MB of memory at the start and at the end, 330 frames, every minute in the report, and no error. The sample clip of the lecture hall played again and again, so this is not a real lesson.

## Stage 5B: a better thermal model

- A. The starting network is `enet_b0_8_best_afew` from EmotiEffLib. Only numbers are read from its file, and it gives the same answers as the maker's ONNX file. Its licence is not clear, so our model is for non-commercial research only ([DATA.md](DATA.md#models)).
- B. The recipe and the rule were pushed in commit `8a1e130`, before the full run. The recipe ran once.
- C. Result on unseen people: **53% right** (46 to 60%). The first model got 49%, and guessing gets 21%. Better than the first model for 8 of 10 people, by 4 points (2 to 6). Outside the head 21%, random split 91%.
- D. The page has the new model, a new "Not sure" limit, and a part about the step from the first model to this one, with the rough tests that led to it.

The recipe was chosen from several attempts on the same 10 people, so a clean check needs new people. Not tested: the same things as in stages 5 and 6.

Checked on the live site, 30 December 2026, after the merge: 110 of the 112 browser tests passed at the first try. In two class view tests the 15 MB class view model did not download in time, with four tests at once. Run again three times at both sizes, they all passed. That code did not change. On the laptop, the first thermal answer took 3.1 seconds with a download of 18.5 MB, and the next ones a median of 0.21 seconds.

## Stages 5 and 6: the thermal model and its page

- A. Data: 2,274 of 2,485 pictures, of 10 people, kept outside the repo. 211 were left out, because it is not certain who is in them.
- B. Preparation, in `training/thermal-emotion/lib/prepare.py`: print cut off, five colour styles to grey, cropped to the head. `apps/web/src/thermal/prepare.ts` does exactly the same in the browser.
- C. The plan was pushed in commit `b5ae6f9`, before the first full run. EfficientNet-B0 was dropped before any score was known, because it needed about 2.6 hours.
- D. Result on unseen people: **49% right** (42 to 56%), and guessing gets 21%. Better than guessing for 10 of 10 people. All numbers are in [RESULTS.md](RESULTS.md#thermal-emotion-is-it-right).
- E. The page: a picture from the device or one of two samples, colours, head box, grey picture, five scores, "Not sure", and the whole study. The model runs in its own worker.
- F. Tests: the browser against Python (pixels and scores), privacy, accessibility, and errors. The browser tests found two bugs, both fixed: a failed download could lock the button, and a fast click could show the answer of the picture before.

Not tested: thermal pictures from other cameras with a known emotion, women and children, and a real phone.

## Stages 3 and 4: the lesson report and saved lessons

- A. Report, in `apps/web/src/lesson` and `components/lesson`: averages, a timeline by minute, up to three minutes to look at, a note, CSV and print. It needs no account and no API. The example lesson has 40 made-up minutes and says "Sample data" on the screen, in the print and in the CSV.
- B. The site reaches the API at `/api` on its own address, and the Content Security Policy allows only our own site. `API_URL` sets the API for `vite` and `vite preview`. `VITE_API_URL` is no longer used, so it can be deleted in Vercel.
- C. Sign-in, in `services/api/app`: `passwords.py`, `attempts.py`, `guard.py` and `accounts.py`. The site's side is `apps/web/src/lib/api.ts` and `components/account`.
- D. Saved lessons: `lessons.py`, and migration `0002_accounts`, which stops if a lesson table is not empty.
- E. Tests: the API on a real Postgres, and browser tests at two sizes. `lessons-real.spec.ts` uses a real API and database, in CI and once on the live site.
- F. Lessons page, How it works page and documents, with decisions 25 to 32.

Checked on the live site, 30 December 2026, after the merge:

- The whole path with the real API and database: sign up, count a sample clip, save, reload, edit, delete, recovery code, delete the account. Run once, at the desktop size.
- The other 102 browser tests, at both sizes, with a stand-in for the API's answers.
- Through `/api`: answers are not cached, another `Origin` gets 403, and a form gets 415. The new tables were made, so the old lesson tables were empty.

Not tested: a real lesson of 40 minutes or more, a real phone, Firefox and Safari, and an API that was really asleep.

## Stage 2B: looking down, done

- A. Data: one part of SCB-Dataset, kept outside the repo. 25 videos and the pictures without a video number for training, 6 videos for validation, 12 for the test. Seven pictures that show a test room were left out.
- B. Claude, an AI, marked 1,200 training heads and 402 validation heads. The dataset's "turned" marks also needed a check, because some of those heads are turned and down.
- C. Anshuman marked 444 test heads and 40 repeats on a page that runs only on this computer. The whole pictures were marked a second time, because the first time they were saved without being looked at.
- D. Training: MobileNetV3-small, chosen on the validation videos ([runs](../training/looking-down/RUNS.md)). The model, its threshold and the test script were pushed in commit `353487e` before the marks were opened.
- E. The test ran once. **The rule was not passed:** the model finds 57% of the lowered heads, and the rule asked for 65%. All numbers are in [RESULTS.md](RESULTS.md).
- F. Not on the page, because of that rule. A finished draft of the page change is kept outside the repo.
- G. [Model card](MODEL-CARD.md), licence notes and decisions 21 to 24.

Weak points that the test showed:

- Reflections in a mirror or a window are counted as heads. In the 12 whole pictures, Large class had 34 false heads and Large room 65.
- The share of heads found is not really known: some heads that no class size finds were not marked.
- The page counts 63% of the turned heads as facing the front. Not tuned, because the test videos may not be used for that.

## Stage 2: class view, done

- A. Small fixes: a slash at the end of `VITE_API_URL`, security headers, the same headers in `vite preview`, and an error for a missing model file.
- B. Engine in `apps/web/src/engine`: a Web Worker, WebGPU then WebAssembly, one, three or seven passes, the counting rules, and 8 camera places. Every threshold is in `settings.ts`.
- C. Class view page: video or webcam, set-up, counting area, blurred heads, totals now and minute by minute, and a message for each problem.
- D. Tests: unit tests for every rule, and browser tests at two sizes with the real model on a NASA portrait. One of them records every request while a video runs, and fails if anything is sent.
- E. Speed and download size, measured on Anshuman's laptop: [RESULTS.md](RESULTS.md).
- F. Two sample clips from Pexels, chosen by Anshuman: a full lecture hall and a small class. In a few frames checked by eye, about 45 people can be seen in the hall and the page counted 38 to 43, with no false head. In the small class it always found the 5 students, plus the lecturer when in view, and for a moment a bag and a hand.
- G. Documents and the credits on the How it works page.
- Head directions checked by eye on NASA pictures of Mission Control (not in the repo): 14, left-side, has the nose pointing to the right edge of the picture, and 10, right-side, to the left edge.

Checked on the live site, 30 December 2026, after the merge:

- All 76 browser tests passed (38 at each screen size). They use a stand-in for the API's answers.
- With the real API, the footer said "API and database awake".
- The full lecture hall was counted in 12 frames, one after another: 38 to 42 heads.

To run the tests on an online site, set `SITE_URL` to its address, then `pnpm e2e`. A Vercel preview asks for a login, so it also needs `VERCEL_AUTOMATION_BYPASS_SECRET`.

Known weak points:

- Small heads. In a wide, dark NASA picture of a control room (41g-90111, not in the repo) a little over 20 people can be seen. Large class counted 7, and Large room counted 22. This is one picture, not a score.
- Missed heads are not blurred, because the page can only blur what it finds. In the full lecture hall, one very close head at the bottom, seen from behind, was missed in all 12 frames.
- False heads. In the test clip with a very small crew, the model can take the badges on a space suit for a head. More looks give more chances for that. Stage 2B tested both: see [RESULTS.md](RESULTS.md).

Not tested:

- A real class. The browser tests use 7 people, and the hand check in Stage 2B used still pictures, not a video of a whole lesson.
- Firefox, Safari and a real phone. The webcam tests use a fake camera. Anshuman tried a real webcam on the preview by hand.
- A real "not enough memory" error. Only the message for it is tested.
- WebGPU in CI, because GitHub's computers have no graphics card. It was checked by hand on Anshuman's laptop, and gave the same counts as WebAssembly.

## Stage 1: done

- A. Tools: Git, Node 24, pnpm, Python 3.12, uv and gitleaks all run on the PC.
- B. Project structure, rules, plan, decisions and free limits.
- C. API with `/health` and `/ready`, database tables and first migration, Dockerfile, 33 tests.
- D. Website: five pages, the distance demo and the footer status. 15 unit tests and 30 browser tests (15 at each of two screen sizes).
- E. CI: web checks, browser tests at two sizes, API tests on a real Postgres, a Docker build that is started and checked, and a secret scan of the whole history.
- F. Deployed on free plans, and checked live on 29 December 2026:
  - Website: https://thermal-facial-emotion-detection.vercel.app (Vercel Hobby, Root Directory `apps/web`, `VITE_API_URL` set in Vercel). Every push to `main` goes live.
  - API: https://thermal-emotion-api.onrender.com (Render free, Singapore, made from `render.yaml` with New > Blueprint). `DATABASE_URL` is set in Render only.
  - Database: Neon free project `thermal-emotion`, Singapore, Postgres 18, direct connection.
  - 28 browser tests passed on the live site with the real API (14 at each screen size). The one about a sleeping API runs only in CI, with a stand-in API.
- G. README, free limits and decisions, up to date for what exists today.

## Next

- Nothing planned. Later ideas are in [PLAN.md](PLAN.md).

## Blocked

- Nothing.

## Good to know

- Preview sites that Vercel makes for pull requests have a different address, so CORS refuses them. Their footer will say the API is waking up, then not answering. The rest of the site works.
- Smart App Control blocks Render's command line tool on Anshuman's PC, because it is not signed. Use the Render dashboard, or change `render.yaml` and push.
- Not tested yet: how long the live API really takes to wake after 15 quiet minutes.
- On Anshuman's PC another program uses port 8000, so the API uses 8010 by default.
