# Thermal Facial Emotion Detection

It counts how many students in a video face the front of a class, and it tries to read an acted emotion from a thermal picture of one face. Both run inside your browser, and no picture ever leaves it.

**[Try it](https://thermal-facial-emotion-detection.vercel.app)**: sample clips and sample pictures are ready. It is a free, non-commercial research demo and portfolio project.

![The class view counting a full lecture hall, with every head it found blurred: 42 heads, 30 facing the front, 11 turned away and 1 can't tell.](docs/class-view.png)

_Class view, on a [stock clip from Pexels](docs/DATA.md#sample-clips-on-the-site). Nobody has checked the counts in this picture. The page missed two heads at the bottom edge, so we blurred those ourselves._

| Thermal close-up | Lesson report |
| --- | --- |
| ![A thermal picture with a box around the head, and the scores that the model gives to each emotion.](docs/thermal-close-up.png) | ![A report with the averages of one lesson, marked as sample data.](docs/lesson-report.png) |

_The thermal picture is by [Jarek Tuszyński, CC BY-SA 3.0](https://commons.wikimedia.org/wiki/File:Thermal_image_-_face_-_3.jpg). Nobody knows which emotion is right. The numbers in the report are made up._

## How good is it?

| | Right | Always guessing | Tested on |
| --- | --- | --- | --- |
| **Thermal model, 3 emotions** (acted: neutral, happy, surprised) | **76%** (95% range 72 to 80%) | 34% | 122 people from two datasets, each one left out of the training once |
| **"Looking down" model, not on the site** | 78% (72 to 84%) | 70% | 423 heads from 12 new classroom videos |

The class view uses a head model that we did not train. Against marks made by hand on the same 423 heads, it got 93% of the heads that face the front, but only 33% of the turned ones. So it counts too many heads as facing the front.

The model before this one named 5 emotions and got 53%, with 21% for guessing. Three emotions are easier than five, so the two scores can't be compared directly.

An [automatic test](apps/web/src/thermal/scores.test.ts) compares these numbers with the results files. All tables are in [RESULTS.md](docs/RESULTS.md).

## What the project taught us

- **A model can be right without looking at the face.** The camera prints the date and time on each picture, and most emotions were recorded on their own dates. A model that saw only this strip was right for 62% of the pictures. So we cut the strip off.
- **A random split flatters.** With the same people in training and test, our model with 5 emotions got 91%. With people it had never seen, it got 53%. Only the second number says something about a new person.
- **Set the rule first, then keep to it.** Our "looking down" model had to find 65% of the lowered heads. In new classrooms it found 57%, so it is not on the site.

## How it fits together

```mermaid
flowchart LR
  camera["Video or webcam"] -->|never leaves the browser| visitor
  visitor["Visitor's browser<br/>runs the models"] -->|"opens the site,<br/>downloads the models"| web["Website<br/>React on Vercel"]
  visitor -->|"/api: sign-in, and class totals<br/>when you press Save"| web
  web -->|passes /api on| api["API<br/>FastAPI on Render"]
  api --> db[("Database<br/>Postgres on Neon")]
```

- **Website:** React, TypeScript, Vite and Tailwind. The models run in Web Workers with ONNX Runtime, on the graphics card (WebGPU) or the processor (WebAssembly).
- **API:** Python, FastAPI and Postgres, only for accounts and saved class totals. It sleeps when nobody uses it. Everything else keeps working meanwhile.
- **Training:** PyTorch, on the processor of a laptop. The [thermal model](training/thermal-emotion) and the ["looking down" model](training/looking-down) each have their plan, code and results.
- **Checks:** Vitest, Playwright, pytest and GitHub Actions.

It was built with [Claude Code](https://claude.com/claude-code). Anshuman set the goals and the rules, chose the data, and marked the test heads by hand. Claude wrote most of the code. The [decisions](docs/DECISIONS.md) say what was chosen and why.

## Limits

- **A face does not prove what someone feels.** The thermal model learned from acted emotions of 122 people in front of two cameras: 74 women and 38 men in one dataset, and 10 people who all seem to be men in the other. It only knows three emotions.
- **Its score may be slightly too kind,** because we chose the recipe after several attempts on 10 of these people.
- **Facing the front does not prove that a student understands.** The page also can't recognise looking down. It counts most of those heads as facing the front.
- The class view can miss heads that are small, hidden or in the dark, and it can take a reflection for a head.
- **Not for use in a real classroom.** EU law bans AI that infers emotions in schools, except for medical or safety reasons ([AI Act, Article 5](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-5)).

## Privacy

- **Class totals only.** The site never stores, shows or exports a label, score, name or ID for one student.
- **Nothing about a lesson is sent until you press Save.** Then only these are sent: the name, note, start time, length and source of the lesson, and for each minute the number of frames and the sum of each group. The API refuses any other field.
- **No other account can open your lessons.** Passwords, recovery codes and sessions are kept as hashes. Notes and names of lessons are not encrypted, so the owner of the database could read them. Deleting an account deletes its lessons.
- **No images leave the browser.** Video frames, face crops and face measurements are never saved or uploaded.
- **The thermal page keeps nothing.** The picture is not sent, saved or joined to a lesson.
- **No dataset pictures.** They show real people, so they are never in this repo or on the site. The browser tests use one official NASA portrait.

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

Then open http://localhost:8010/health. The API starts without a database, but sign-in and saving need one: put its address in `.env` as `DATABASE_URL`. The website sends `/api` to port 8010. If your API runs somewhere else, set it first: `$env:API_URL = "http://localhost:8020"`.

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

One browser test makes an account and saves a lesson with a real API and database. It runs in GitHub Actions. To run it yourself, start the API with a database, then use `$env:REAL_API = "1"; pnpm e2e lessons-real`. It deletes its account at the end.

## More documents

[Results](docs/RESULTS.md) · [Model cards](docs/MODEL-CARD.md) · [Datasets and models](docs/DATA.md) · [Decisions](docs/DECISIONS.md) · [Plan](docs/PLAN.md) · [Progress](docs/PROGRESS.md) · [Free limits](docs/LIMITS.md)

## Licences and credits

Made by Anshuman Anand Nayak. The code is under the [MIT License](LICENSE), which covers the code only.

- **Our two models** are for non-commercial research only, because they learned, directly or through another network, from non-commercial data.
- **The class view model** is DEIMv2-Wholebody34 by PINTO0309, under Apache 2.0 and Meta's DINOv3 License. **Made with DINOv3.**
- **The thermal model** learned from the [Comprehensive Facial Thermal Dataset](https://data.mendeley.com/datasets/8885sc9p4z/1) (CC BY 4.0) and the [Tufts Face Database](http://tdface.ece.tufts.edu/) (non-commercial research), and started from a network of [EmotiEffLib](https://github.com/HSE-asavchenko/face-emotion-recognition).
- **The sample clips and pictures** are from Pexels and Wikimedia Commons, under their own licences.

None of these makers endorse this project. [DATA.md](docs/DATA.md) has every source, link and licence.
