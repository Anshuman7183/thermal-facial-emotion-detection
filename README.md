# Thermal Facial Emotion Detection

**Live site:** https://thermal-facial-emotion-detection.vercel.app

**Status: in progress.** Stage 1 of 8 is done: the site, API and database are live. The two main features are not built yet.

This is a free, non-commercial research demo and portfolio project. The finished site will show a teacher how a class of up to 50 students is following a lesson.

## What works today

- A website with an interactive demo. It shows how many camera pixels land on a face between 1 and 8 metres, and why the project needs two cameras.
- An API with two addresses: [`/health`](https://thermal-emotion-api.onrender.com/health) and [`/ready`](https://thermal-emotion-api.onrender.com/ready). It sleeps when nobody uses it, so the first answer can take about a minute.
- Database tables for lesson totals. Nothing can write to them yet.

## What is planned

1. **Class view, normal camera.** It will count how many faces are facing the front, looking down or turned away, as class totals for each minute.
2. **Thermal close-up.** For one face about 1 metre from a thermal camera, a separate model will read the emotion from the heat pattern.

[docs/PLAN.md](docs/PLAN.md) has all 8 stages, and [docs/PROGRESS.md](docs/PROGRESS.md) shows where the project is now.

## How it fits together

```mermaid
flowchart LR
  visitor["Visitor's browser"] -->|opens the site| web["Website<br/>React on Vercel"]
  visitor -->|"asks: are you awake?"| api["API<br/>FastAPI on Render"]
  api --> db[("Database<br/>Postgres on Neon")]
```

From Stage 2, the models run inside the visitor's browser. Video never goes to the server. The site keeps working while the API is asleep.

## Privacy rules

- **Class totals only.** The class view never stores, shows or exports a label, score, name or ID for one student.
- **No images leave the browser.** Video frames, face crops and face measurements are never saved or uploaded.
- **No dataset pictures.** They show real people, so they are never in this repo or on the site.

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
pnpm exec playwright install --only-shell chromium
pnpm e2e

# In services/api
uv run ruff check .; uv run python -m pyright; uv run python -m pytest
```

The database tests need an empty Postgres database whose name ends in `_test`, with its address in `TEST_DATABASE_URL`. Without one they are skipped on your computer. GitHub Actions always runs them.

## More documents

- [Decisions](docs/DECISIONS.md): what was chosen and why
- [Free limits](docs/LIMITS.md): what the free plans allow
- [Datasets and models](docs/DATA.md): none are used yet

## Author

Anshuman Anand Nayak. The code is under the [MIT License](LICENSE). The licence covers the code only.
