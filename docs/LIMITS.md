# Free limits

Read from the official pages on **29 December 2026**, and the class view part on 30 December 2026. Limits change, so read them again before relying on one.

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

## Class view

| Limit | Value | Source |
| --- | --- | --- |
| Download | About 20 MB on the first visit, so 100 GB of Vercel data is about 5,000 first visits a month | [RESULTS.md](RESULTS.md) |
| Browser | Needs WebAssembly. Uses WebGPU when the browser and computer have it | [ONNX Runtime Web](https://onnxruntime.ai/docs/tutorials/web/) |
| Processor | ONNX Runtime uses half of the processor's cores, and 4 at most | [Flags](https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html) |
| Speed | One frame every 2 seconds, or slower | [settings.ts](../apps/web/src/engine/settings.ts) |
| Class size | Made for up to 50 students, but not tested with a real class yet. Small heads can be missed, and Large room finds more of them than Large class | [PROGRESS.md](PROGRESS.md) |
| Vercel previews | They ask for a Vercel login. Hobby allows one shareable link for the whole account | [Shareable links](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/sharable-links) |

## Not confirmed on the pages read

- Whether Render or Vercel ever asks a new account for a card at sign-up. Neither asked for one here, on accounts that already existed. If either one does, stop.
- Whether Render's own health check counts as traffic that keeps a free service awake.
- The exact wording of Vercel's non-commercial rule for Hobby. This project is non-commercial either way.
