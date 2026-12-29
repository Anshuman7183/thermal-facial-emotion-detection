# Decisions

Each entry is short: what was chosen, why, and what it costs.

## 1. Two cameras instead of one (29 Dec 2026)

A low-cost thermal camera has 256 pixels across. At 8 metres a whole face is under 7 of those pixels, so there is no detail to read. A normal 4K camera still has about 51 pixels on the same face.
So the normal camera covers the class, and the thermal camera is used only at about 1 metre. The cost is two separate models.

## 2. Models run in the browser (29 Dec 2026)

Video of students is never uploaded, so there is no server copy to leak and no server bill for video.
The cost is that speed depends on the visitor's computer.

## 3. Neon for the database, not Render Postgres (29 Dec 2026)

Render deletes a free Postgres database after it expires, 30 days from creation. Neon's free plan has no end date.
The cost is that Neon sleeps after 5 quiet minutes, so the API checks each connection before using it.

## 4. One web package, no workspace (29 Dec 2026)

`apps/web` has its own `package.json` and lock file. There is only one JavaScript package, so a pnpm workspace would add files and no benefit.
If a second package appears, this is the place to change it.

## 5. TypeScript 6.0, not 7.1 (29 Dec 2026)

typescript-eslint accepts TypeScript below 6.1 only. TypeScript 6.0.3 is the newest version that the type checker, the linter and the editor all support.
Move up when typescript-eslint does.

## 6. Node 24 on the PC, Node 26 in CI and on Vercel (29 Dec 2026)

Node 26 is the current LTS and Vercel's default. The PC has Node 24, which is also an LTS line, and other projects on it depend on that.
Node only builds the site and never runs in production, so both are allowed and both are tested.

## 7. Migrations run when the API starts (29 Dec 2026)

Render's free plan has no separate step before a deploy, so the API updates the tables itself as it starts.
If the database can't be reached, it logs that and starts anyway. `/ready` then says `unreachable` or `needs_migration`.
If a migration is itself broken, the API stops, so Render cancels the deploy and keeps the old version.

## 8. One database address, without Neon's pooler (29 Dec 2026)

Neon advises a direct connection for migrations. The API runs as one small instance with at most two connections, so it does not need a pooler either.
One `DATABASE_URL` is simpler than two. If the API ever runs as many instances, add the pooled address for normal use.

## 9. Local tools run as Python modules (29 Dec 2026)

Smart App Control blocks the small launcher files that uv makes for pytest and pyright. `python -m pytest` and `python -m pyright` run the same tools through Python and are not blocked.
