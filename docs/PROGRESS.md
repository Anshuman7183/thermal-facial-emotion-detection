# Progress

Last updated: 29 December 2026

**Now: Stage 1.** Work goes straight to `main` during this stage.

## Done

- A. Tools: Git, Node 24, pnpm, Python 3.12, uv and gitleaks all run on the PC.
- B. Project structure, rules, plan, decisions and free limits.
- C. API with `/health` and `/ready`, database tables and first migration, Dockerfile, 33 tests.
- D. Website: five pages, the distance demo and the footer status. 15 unit tests and 30 browser tests (15 at each of two screen sizes).
- E. CI: web checks, browser tests at two sizes, API tests on a real Postgres, a Docker build that is started and checked, and a secret scan of the whole history.
- G. README, free limits and decisions, up to date for what exists today.

## Next

- F. Deploy, one step at a time with Anshuman:
  1. Neon: **done.** Free project `thermal-emotion` in Singapore, Postgres 18 (the version CI tests). A direct connection, with pooling off, was tested and works.
  2. Render: **done.** Free web service in Singapore, made from `render.yaml` with New > Blueprint: https://thermal-emotion-api.onrender.com. `/ready` says the database is OK, so the first migration ran.
  3. Vercel: **set up.** Hobby project connected to this repo, Root Directory `apps/web`, with `VITE_API_URL` set to the Render address. The first push after this puts it live.
  4. `WEB_ORIGIN` with the Vercel address is in `render.yaml`. Still to check: the live footer says the API is awake.
- Final checks on the live site, then the Stage 1 report. Do not start Stage 2.

## Blocked

- Smart App Control blocks Render's command line tool on this PC because it is not signed, so the Render step is done in the dashboard.

## Good to know

- Preview sites that Vercel makes for pull requests have a different address, so CORS refuses them. Their footer will say the API is waking up, then not answering. The rest of the site works.
- On Anshuman's PC another program uses port 8000, so the API uses 8010 by default.
