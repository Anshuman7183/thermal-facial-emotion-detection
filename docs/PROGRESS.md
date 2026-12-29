# Progress

Last updated: 29 December 2026

**Now: Stage 1 is done.** Stage 2 starts only when Anshuman says so.

## Done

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

- Stage 2, on its own branch with a draft pull request. See [PLAN.md](PLAN.md).

## Blocked

- Nothing.

## Good to know

- Preview sites that Vercel makes for pull requests have a different address, so CORS refuses them. Their footer will say the API is waking up, then not answering. The rest of the site works.
- Smart App Control blocks Render's command line tool on Anshuman's PC, because it is not signed. Use the Render dashboard, or change `render.yaml` and push.
- Not tested yet: how long the live API really takes to wake after 15 quiet minutes.
- On Anshuman's PC another program uses port 8000, so the API uses 8010 by default.
