# Progress

Last updated: 30 December 2026

**Now: Stage 2 is done and live.** [Pull request 1](https://github.com/Anshuman7183/thermal-facial-emotion-detection/pull/1) was merged into `main` on 30 December 2026. 

**Being built: Stage 2B, looking down,** on the branch `stage-2b-looking-down`.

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
- False heads. In the test clip with a very small crew, the model can take the badges on a space suit for a head. More looks give more chances for that. Stage 2B should test both.

Not tested:

- A real class. The browser tests use 7 people, and no count has been properly compared with a hand count.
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

- Stage 2B, looking down and a hand check of the counts. See [PLAN.md](PLAN.md).

## Blocked

- Nothing.

## Good to know

- Preview sites that Vercel makes for pull requests have a different address, so CORS refuses them. Their footer will say the API is waking up, then not answering. The rest of the site works.
- Smart App Control blocks Render's command line tool on Anshuman's PC, because it is not signed. Use the Render dashboard, or change `render.yaml` and push.
- Not tested yet: how long the live API really takes to wake after 15 quiet minutes.
- On Anshuman's PC another program uses port 8000, so the API uses 8010 by default.
