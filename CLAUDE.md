# Project rules

Read this file, then `docs/PROGRESS.md`, before doing anything. `docs/PLAN.md` holds the stages.

Thermal Facial Emotion Detection is a free, non-commercial research demo by Anshuman Anand Nayak. It shows a teacher how a class is following a lesson, as class totals only.

## Rules

1. **Free only.** Never turn on billing or add a card. If something needs payment, stop and tell Anshuman.
2. **Don't guess.** Before using a library, service or limit, read its official docs that day. If something can't be confirmed, say so.
3. **Never invent data, results or scores.** Made-up data is allowed only in tests, or on screen when it is clearly labelled "Sample data".
4. **Scores need proof.** A model score may appear on the site or in the README only when the code that produced it is in this repo. Emotion scores must come from people the model never saw in training, and must be shown next to the score for always guessing the most common answer.
5. **Class totals only.** Never store, show or export a label, score, name or ID for one student in the class view.
6. **No images leave the browser.** Never save or upload video frames, face crops or face measurements.
7. **No dataset pictures** in the repo or on the site, because they show real people. List every dataset and model, with its licence and link, in `docs/DATA.md` before using it.
8. **Secrets** live only in each service's own settings and in a local `.env` file that Git ignores. Never print, log or commit one, or put one on a command line. Anshuman pastes keys in personally, with one exception: for the Stage 1 deployment, Claude may move the database key from Neon to Render, keeping it in memory only.
9. **Keep it simple enough to explain in an interview.** Add a package only when it is needed. Write each big decision in `docs/DECISIONS.md` in 3 to 5 lines.
10. **Windows.** Give PowerShell commands. Smart App Control is on and may block unsigned tools. Never ask to turn it off. Run a blocked check in GitHub Actions instead.
11. **Branches.** Stage 1 goes straight to `main`. From Stage 2, use one branch for each stage, open a draft pull request at the start, and merge only when Anshuman says "merge".
12. **Every stage ends** with passing tests, a short report and a stop.

## Working habits

- Commit and push after every small finished piece. Never force push or rewrite history.
- The repo is public. Run `gitleaks git --staged --redact .` before every commit and `gitleaks git --redact .` before every push.
- Update `docs/PROGRESS.md` with each push, so another session can continue from GitHub alone.
- Don't add anything that keeps the Render service awake. It shares 750 free hours a month with two other projects.

## Commands

See "Run it on your computer" in `README.md`.
