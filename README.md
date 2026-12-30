# Thermal Facial Emotion Detection

**Live site:** https://thermal-facial-emotion-detection.vercel.app

**Status: in progress.** The class view, the lesson report, saved lessons and the thermal close-up work. Final testing is next.

This is a free, non-commercial research demo and portfolio project. It is made to show a teacher how a class of up to 50 students is following a lesson.

![The class view counting a full lecture hall. Every head that was found has the same plain outline, all heads are blurred, and the page shows 42 heads: 30 facing the front, 11 turned away and 1 can't tell.](docs/class-view.png)

*A [stock clip from Pexels](docs/DATA.md#sample-clips-on-the-site). The people in it have nothing to do with this project. The counts in this picture have not been checked by hand. The page blurs only the heads it finds. It missed two at the bottom edge, so we blurred those in this picture ourselves.*

## What works today

- **Class view.** From a video or a webcam, it counts how many heads are facing the front, turned away, or can't be told, now and for each minute. It runs inside the browser, and shows class totals only. Two sample clips are ready to try.
- A website with an interactive demo. It shows how many camera pixels land on a face between 1 and 8 metres, and why the project needs two cameras.
- **Thermal close-up.** Choose a thermal picture of one face, and our own small model scores five acted emotions, inside the browser. **On people it had never seen it was right for 53% of the pictures, and always guessing gets 21%.** It is our second model; the first one got 49%. The page shows the whole test, also what went wrong. Two sample pictures are ready to try.
- **Lesson report.** After a run, "See the lesson" shows the averages, a timeline by minute and up to three minutes to look at. You can add a note, download it as CSV and print it, without an account. There is an [example lesson](https://thermal-facial-emotion-detection.vercel.app/lessons/example) with made-up numbers.
- **Saved lessons.** With a username and a password, you can save the class totals of a lesson, open them later, change them and delete them. No email address is needed.
- An API with two public addresses for checks: [`/health`](https://thermal-emotion-api.onrender.com/health) and [`/ready`](https://thermal-emotion-api.onrender.com/ready). It sleeps when nobody uses it, so the first answer can take about a minute.

## What is planned

Confusion, but only if a model beats guessing on unseen people, and then full testing and the launch.

[docs/PLAN.md](docs/PLAN.md) has all the stages, and [docs/PROGRESS.md](docs/PROGRESS.md) shows where the project is now.

## How it fits together

```mermaid
flowchart LR
  camera["Video or webcam"] -->|never leaves the browser| visitor
  visitor["Visitor's browser<br/>runs the models"] -->|"opens the site,<br/>downloads the models"| web["Website<br/>React on Vercel"]
  visitor -->|"/api: sign-in, and class totals<br/>when you press Save"| web
  web -->|passes /api on| api["API<br/>FastAPI on Render"]
  api --> db[("Database<br/>Postgres on Neon")]
```

The models run in Web Workers with ONNX Runtime. The class view runs on the graphics card (WebGPU) when there is one and with WebAssembly when there isn't. On the laptop we measured, plugged in, a frame of a large class took a median of 0.36 seconds with WebGPU and 0.60 seconds with WebAssembly ([how it was measured](docs/RESULTS.md)). Everything except sign-in and saving keeps working while the API is asleep.

## Known limits

- **The page counts too many heads as facing the front.** We compared it with marks made by hand on 423 heads from 12 classroom videos. It got 93% of the heads that face the front, but only 33% of the turned ones. Those were still pictures from one set of school classrooms in China, so other rooms can be different ([results](docs/RESULTS.md)).
- **It can't recognise looking down.** We trained a small model for it, but in new classrooms it found only 57% of the lowered heads. Our rule asked for 65%, so it is not on the page ([model card](docs/MODEL-CARD.md)).
- The model can miss heads that are small, hidden or in the dark, and it can take something else for a head, such as a reflection in a mirror or a window. The Large room setting finds more of the small ones, but it is slower.
- A student who looks down at a notebook is mostly counted as facing the front, and sometimes as turned away or can't tell.
- **The thermal model is often wrong.** It learned from only 10 people, who all seem to be men, with acted emotions, one camera and mostly side views. The score may be slightly too kind, because this recipe was chosen from several attempts on the same people. A clean check needs new people ([results](docs/RESULTS.md#thermal-emotion-is-it-right)).
- **Its dataset gives the answer away.** A model that only read the printed date and time was right for 62% of the pictures, so we cut the print off.
- Facing the front does not prove that a student understands, and turned away does not prove that they don't.

## Privacy rules

- **Class totals only.** The site never stores, shows or exports a label, score, name or ID for one student.
- **Nothing about a lesson is sent until you press Save.** Then only these are sent: the name, note, start time, length and source of the lesson, and for each minute the number of frames and the sum of each group. The API refuses any other field.
- **No other account can open your lessons.** Passwords, recovery codes and sessions are kept as hashes. Notes and names of lessons are not encrypted, so the owner of the database could read them. Deleting an account deletes its lessons.
- **No images leave the browser.** Video frames, face crops and face measurements are never saved or uploaded.
- **The thermal page keeps nothing.** The picture is not sent, saved or joined to a lesson.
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

- [Decisions](docs/DECISIONS.md): what was chosen and why
- [Free limits](docs/LIMITS.md): what the free plans allow
- [Results](docs/RESULTS.md): how often both models are right, their speed and their download size
- [Model cards](docs/MODEL-CARD.md): our own thermal emotion model, and our "looking down" model that is not on the page
- [Datasets and models](docs/DATA.md): what is used, with licences and links

## Author

Anshuman Anand Nayak. The code is under the [MIT License](LICENSE). The licence covers the code only. The sample clips are from Pexels and the two sample pictures from Wikimedia Commons, and they are not covered. Our two own models are not covered either. They learned, directly or through another network, from non-commercial data, so they are for non-commercial research only. The class view model has its own licences, Apache 2.0 and Meta's DINOv3 License. **Made with DINOv3.** See [DATA.md](docs/DATA.md).
