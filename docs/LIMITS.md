# Free limits

Read from the official pages on **29 December 2026**. The class view part, `/api` and the restore window were read on 30 December 2026. Limits change, so read them again before relying on one.

## Render (API)

| Limit | Value | Source |
| --- | --- | --- |
| Sleep | After 15 minutes with no inbound traffic | [Free](https://render.com/docs/free) |
| Wake | About one minute | [Free](https://render.com/docs/free) |
| Running time | 750 hours a month, shared by every free service in the workspace. When they run out, all free services stop until next month | [Free](https://render.com/docs/free) |
| Outbound data | 5 GB a month. With no payment method, services stop until next month | [Bandwidth](https://render.com/docs/outbound-bandwidth) |
| Build time | 500 minutes a month. With no payment method, new builds stop until next month | [Builds](https://render.com/docs/build-pipeline) |
| Size | 0.1 CPU and 512 MB memory, one instance | [Blueprint](https://render.com/docs/blueprint-spec) |
| Health check | Must answer within 5 seconds. A failing instance restarts after 60 seconds | [Health checks](https://render.com/docs/health-checks) |
| Not included | Disks, shell access, pre-deploy commands | [Free](https://render.com/docs/free) |
| Free Postgres | Expires 30 days after creation, so this project does not use it | [Free](https://render.com/docs/free) |

## Neon (database)

| Limit | Value | Source |
| --- | --- | --- |
| Compute | 100 CU-hours a month for each project. When they run out, the database stops until the next billing period | [Plans](https://neon.com/docs/introduction/plans) |
| Sleep | After 5 minutes with no activity. Can't be turned off on the free plan | [Plans](https://neon.com/docs/introduction/plans) |
| Wake | Usually a few hundred milliseconds | [Latency](https://neon.com/docs/connect/connection-latency) |
| Storage | 1 GB for each project | [Plans](https://neon.com/docs/introduction/plans) |
| Outbound data | 5 GB a month for each project | [Plans](https://neon.com/docs/introduction/plans) |
| Restore window | 6 hours | [Plans](https://neon.com/docs/introduction/plans) |
| Card | Not required | [Pricing](https://neon.com/pricing) |

## Vercel Hobby (website)

| Limit | Value | Source |
| --- | --- | --- |
| Data to visitors | 100 GB a month | [Hobby](https://vercel.com/docs/plans/hobby) |
| Deployments | 100 a day, one at a time | [Limits](https://vercel.com/docs/limits) |
| Build time | 45 minutes for each deployment | [Limits](https://vercel.com/docs/limits) |
| Over the limit | Wait until 30 days have passed | [Hobby](https://vercel.com/docs/plans/hobby) |

| Our own API behind `/api` | An answer must start within 120 seconds, on every plan. After that Vercel gives the error `ROUTER_EXTERNAL_TARGET_ERROR` | [Rewrites](https://vercel.com/docs/routing/rewrites) |
| Requests | 1,000,000 a month | [Hobby](https://vercel.com/docs/plans/hobby) |

## Accounts and lessons

These are our own limits. They keep the free database small and make guessing slow.

| Limit | Value |
| --- | --- |
| Accounts | 200 |
| Lessons | 100 for each account, 300 minutes for each lesson |
| Text | 100 characters for a name, 2,000 for a note |
| One request | 100,000 bytes, JSON only |
| Password | 12 to 128 characters, at most two checked at the same time |
| Session | 7 days, and 10 for each account |
| Wrong passwords in 15 minutes | 10 for a username, 30 from an internet address, 300 in total |
| New accounts in a day | 10 from an internet address, 50 in total |

The counters use the first address in `X-Forwarded-For`, which a visitor can fake. Render's documentation doesn't say what it does with that header. That is why there are also limits for each username and in total.

After you delete a lesson or an account, Neon's restore window still has it for up to 6 hours. The owner of the database can also make one snapshot by hand. This project has none.

## Class view

| Limit | Value | Source |
| --- | --- | --- |
| Download | About 20 MB on the first visit, so 100 GB of Vercel data is about 5,000 first visits a month | [RESULTS.md](RESULTS.md) |
| Browser | Needs WebAssembly. Uses WebGPU when the browser and computer have it | [ONNX Runtime Web](https://onnxruntime.ai/docs/tutorials/web/) |
| Processor | ONNX Runtime uses half of the processor's cores, and 4 at most | [Flags](https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html) |
| Speed | One frame every 2 seconds, or slower | [settings.ts](../apps/web/src/engine/settings.ts) |
| Class size | Made for up to 50 students, but not tested with a real class yet. Small heads can be missed, and Large room finds more of them than Large class | [PROGRESS.md](PROGRESS.md) |
| Vercel previews | They ask for a Vercel login. Hobby allows one shareable link for the whole account | [Shareable links](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/sharable-links) |

## Thermal close-up

These are our own limits.

| Limit | Value |
| --- | --- |
| Download | About 6.7 MB at the first answer |
| Picture | A file that the browser can open, 16 to 4,000 pixels on each side |
| Colours | Ice blue, iron, rainbow, red hot and white hot, as this one camera makes them. Others don't work |
| People | The model learned from 10 people, who all seem to be men, with one camera and mostly from the side |

## Not confirmed on the pages read

- Whether requests that Vercel passes on to Render count as "Fast Origin Transfer", which has its own limit of 10 GB a month on Hobby. A saved lesson of 60 minutes is about 6 KB, so this project stays far below it either way.
- Whether Render or Vercel ever asks a new account for a card at sign-up. Neither asked for one here, on accounts that already existed. If either one does, stop.
- Whether Render's own health check counts as traffic that keeps a free service awake.
- The exact wording of Vercel's non-commercial rule for Hobby. This project is non-commercial either way.
