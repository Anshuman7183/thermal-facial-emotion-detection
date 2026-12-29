# Thermal Facial Emotion Detection

**Live site:** https://thermal-facial-emotion-detection.vercel.app

**Status: in progress.** The site, API and database are live, and the class view works. The thermal part is not built yet.

This is a free, non-commercial research demo and portfolio project. It is made to show a teacher how a class of up to 50 students is following a lesson.

![The class view counting a full lecture hall. Every head that was found has the same plain outline, all heads are blurred, and the page shows 42 heads: 30 facing the front, 11 turned away and 1 can't tell.](docs/class-view.png)

*A [stock clip from Pexels](docs/DATA.md#sample-clips-on-the-site). The people in it have nothing to do with this project. The counts have not been checked by hand. The page blurs only the heads it finds. It missed two at the bottom edge, so we blurred those in this picture ourselves.*

## What works today

- **Class view.** From a video or a webcam, it counts how many heads are facing the front, turned away, or can't be told, now and for each minute. It runs inside the browser, and shows class totals only. Two sample clips are ready to try.
- A website with an interactive demo. It shows how many camera pixels land on a face between 1 and 8 metres, and why the project needs two cameras.
- An API with two addresses: [`/health`](https://thermal-emotion-api.onrender.com/health) and [`/ready`](https://thermal-emotion-api.onrender.com/ready). It sleeps when nobody uses it, so the first answer can take about a minute.
- Database tables for lesson totals. Nothing can write to them yet.

## What is planned

1. **Looking down.** The class view can't recognise this yet. We will train a small model for it, and check every count by hand.
2. **Thermal close-up.** For one face about 1 metre from a thermal camera, a separate model will read the emotion from the heat pattern.

[docs/PLAN.md](docs/PLAN.md) has all the stages, and [docs/PROGRESS.md](docs/PROGRESS.md) shows where the project is now.

## How it fits together

```mermaid
flowchart LR
  camera["Video or webcam"] -->|never leaves the browser| visitor
  visitor["Visitor's browser<br/>runs the class view model"] -->|"opens the site,<br/>downloads the model"| web["Website<br/>React on Vercel"]
  visitor -->|"asks: are you awake?"| api["API<br/>FastAPI on Render"]
  api --> db[("Database<br/>Postgres on Neon")]
```

The model runs in a Web Worker with ONNX Runtime, on the graphics card (WebGPU) when there is one and with WebAssembly when there isn't. On the laptop we measured, plugged in, a frame of a large class took a median of 0.36 seconds with WebGPU and 0.60 seconds with WebAssembly ([how it was measured](docs/RESULTS.md)). The site keeps working while the API is asleep.

## Known limits

- **The counts have not been checked against a hand count yet**, so there is no accuracy score.
- The model can miss heads that are small, hidden or in the dark, and it can take something else for a head. The Large room setting finds more of the small ones, but it is slower.
- A student who looks down at a notebook can be counted as turned away or can't tell.
- Facing the front does not prove that a student understands, and turned away does not prove that they don't.

## Privacy rules

- **Class totals only.** The class view never stores, shows or exports a label, score, name or ID for one student.
- **No images leave the browser.** Video frames, face crops and face measurements are never saved or uploaded.
- **No dataset pictures.** They show real people, so they are never in this repo or on the site. The browser tests use one official NASA portrait.

A face does not prove what someone feels. EU law also bans AI that infers emotions in schools, except for medical or safety reasons ([AI Act, Article 5](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-5)). This project is for research, not for use in a classroom.

## Run it on your computer

You need Git, Node.js 24 or newer, pnpm, and uv. These commands are for PowerShell. Start each block in the main folder of the repo.

**Website**

```powershell
cd apps/web
pnpm install
pnpm dev
```

Then open http://localhost:5173.

**API**

```powershell
Copy-Item .env.example .env
cd services/api
uv sync
uv run python -m app.start
```

Then open http://localhost:8010/health. The API starts without a database. To use one, put its address in `.env` as `DATABASE_URL`.

**Checks**

```powershell
# In apps/web
pnpm lint; pnpm typecheck; pnpm test; pnpm build
pnpm exec playwright install chromium
pnpm e2e

# In services/api
uv run ruff check .; uv run python -m pyright; uv run python -m pytest
```

The database tests need an empty Postgres database whose name ends in `_test`, with its address in `TEST_DATABASE_URL`. Without one they are skipped on your computer. GitHub Actions always runs them.

## More documents

- [Decisions](docs/DECISIONS.md): what was chosen and why
- [Free limits](docs/LIMITS.md): what the free plans allow
- [Results](docs/RESULTS.md): measured speed and download size
- [Datasets and models](docs/DATA.md): what is used, with licences and links

## Author

Anshuman Anand Nayak. The code is under the [MIT License](LICENSE). The licence covers the code only. The sample clips are from Pexels and are not covered. The class view model has its own licences, Apache 2.0 and Meta's DINOv3 License. **Made with DINOv3.** See [DATA.md](docs/DATA.md).
