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

## 10. The demo face is calculated, not drawn by hand (29 Dec 2026)

`apps/web/src/lib/face.ts` builds the face from ellipses and soft spots, so no real person or AI-made portrait is needed.
`sensor.ts` then averages it into camera pixels, the way a real sensor does. The number on the page and the blocks in the picture come from the same formula.
Camera pixels smaller than a screen pixel are not calculated, because a screen can't show them.

## 11. The status line asks once, then stops (29 Dec 2026)

The footer asks `/ready` until the API and database are awake, for at most three minutes. After that it never asks again, so an open tab can't use up Render's free hours.
While Render starts, every failure means "waking up", because the browser can't tell a sleeping API from a missing one.

## 12. Two fonts, hosted by us (29 Dec 2026)

Big Shoulders is tall and narrow, so large readings stay compact, like numbers on an instrument. Atkinson Hyperlegible Next was made for people with low vision, so similar letters and numbers look different.
Both come from npm packages and are served from our own site, so no visitor data goes to a font service.

## 13. DEIMv2-Wholebody34 N for the class view (30 Dec 2026)

One small file (15 MB) finds heads, faces and 8 head directions in one go, and its licences allow this use. A face finder alone would miss everyone who is turned away.
It also guesses age group and sex. We never use that: the first line after each run throws it away, and a test checks it.
The cost is that we did not train it. Stage 2B later checked the page against marks made by hand: see [RESULTS.md](RESULTS.md).

## 14. Three passes for a large class (30 Dec 2026)

The model always sees 640 by 640 pixels, so a head at the back of a wide picture becomes very small. We look at the whole frame, then at its left and right parts, which makes heads almost twice as wide in the model's view.
A head cut by the inner edge of a part is dropped, and a head seen twice is counted once.
The cost is about three times the work for each frame, so a small class uses one pass. See [RESULTS.md](RESULTS.md). Decision 19 adds a third size.

## 15. The class view runs in a Web Worker, on the graphics card if there is one (30 Dec 2026)

In the browser, video never has to be uploaded, and there is no server to pay for. The worker keeps the page smooth while the model is busy.
WebGPU is tried first, then WebAssembly, and the page says which one runs. The model and ONNX Runtime come from our own site, with a hash in each file name.
The cost is a first download of about 20 MB, and a speed that depends on the visitor's computer.

## 16. No labels on students (30 Dec 2026)

Every counted head gets the same plain outline, and heads are blurred unless the teacher turns that off. A label on one student would turn a guess about a picture into a judgement about a person.
The counting happens inside the worker, which sends out only totals and head positions. The page never receives a direction or a score, so it can't show one by mistake.

## 17. The security rules live in one file, and are tested (30 Dec 2026)

`vercel.json` lets the site connect only to itself, and since decision 25 not even to the API's own address, so the browser itself blocks an upload to anywhere else. It also turns on the isolation that WebAssembly needs to use more than one thread.
`vercel-rules.ts` makes `vite preview` send the same rules, so the tests run under them. A missing model file gives an error, not the home page.

## 18. A picture from NASA for the browser tests (30 Dec 2026)

The tests run the real model on a real picture, because a drawing would not prove much. The picture is an official portrait of seven astronauts, free of copyright in the United States, and it is not part of the site.
Playwright's small browser has no webcam support, so the webcam tests use its full Chromium with a fake camera.

## 19. Seven passes for a large room (30 Dec 2026)

Three passes still missed small heads. In our test clip, where each head is about 20 pixels wide in a full HD frame, they found none of the seven. Large room looks at the whole frame and then at six parts, in 3 columns and 2 rows, so small heads look up to 2.7 times wider to the model.
Neighbouring parts overlap by about 15%. A box that touches an inner edge of a part is dropped, because the part next to it sees the whole head.
The cost is about seven times the work of one pass, and more chances to take something else for a head. So Large class stays the default.

## 20. Two sample clips, each with its own set-up (30 Dec 2026)

Most visitors have no video of a class, so the page offers a full lecture hall seen from the back and a small class seen from the board. Together they show both directions of the camera.
A clip downloads only when its button is pressed. It sets the camera place and the class size, and gives the visitor's own set-up back when it closes.
We kept the moments when the model is wrong, such as a bag counted as a head, and the page says so.

## 21. Test videos that no model has seen, with marks made by hand (30 Dec 2026)

Heads in one video look alike, so whole videos are on one side only: training, validation or test. Two test videos show the same room, so they stayed together.
Anshuman marked the test heads. Claude, an AI, marked the heads for training and validation. The dataset's own marks miss most lowered heads, so an unmarked head is used only if a model trained on other videos is sure that it is not down.
The model, its threshold and the test script were pushed before the marks were opened, and the test ran once.

## 22. MobileNetV3-small for looking down (30 Dec 2026)

It beat a simple classifier on frozen features and a second small network, MobileNetV4-conv-small, on the validation videos. One training run takes 6 to 11 minutes on a laptop without a graphics card.
The marks made by looking at each head count 2.5 times as much as the dataset's own, because they are more careful. We compared only 1 and 2.5.
The threshold makes the number of "down" answers match the number of heads marked down, because the page shows class totals.

## 23. Half precision for the model file (30 Dec 2026)

FP16 halves the file from 6.4 to 3.4 MB and gives the same score. INT8 is smaller still, but its answers were close to guessing, so it was not an option.

## 24. The looking down group is not on the page (30 Dec 2026)

The rule was set before the test: at least 65% of the "down" answers right, at least 65% of the lowered heads found, and better than always guessing. The model found 57%, so the page did not get the group. Its text now gives the result of the test.
Changing the model now and testing again on the same heads would make the test worthless. A second try needs new test videos.
The same test showed that "turned away" is weak on the page: 63% of the turned heads are counted as facing the front. That is reported, not tuned.

## 25. The API behind our own address (30 Dec 2026)

Browsers can block a sign-in cookie between two addresses, so `vercel.json` sends `/api/*` to the Render API and takes `/api` off the front. `vite` and `vite preview` do the same, with `API_URL`.
The browser then talks to one site only: no CORS rules, and the Content Security Policy allows `'self'` and nothing else.
Every API answer says `no-store`, so Vercel never keeps one. The cost is that each request goes through Vercel and counts for its limits too.

## 26. Our own sign-in, with a username and a password (30 Dec 2026)

There is no email address and no outside sign-in service, so we hold no list of email addresses and no other company takes part. Passwords are hashed with Argon2id at OWASP's setting for 19 MB and 2 rounds, and at most two at a time, because the server has 512 MB.
Passwords have 12 to 128 characters. OWASP now advises at least 15 when there is no second factor, so 12 is a choice for easier use. The limits on wrong passwords make up for part of that.
`argon2-cffi` is the only new package.

## 27. Sessions in the database, and a check on where a request comes from (30 Dec 2026)

A session is a random code in a `__Host-` cookie that scripts can't read. The database holds only its hash, so a copy of the database can't be used to sign in, and signing out really ends it. It ends after 7 days.
A request that changes something must have our site's exact `Origin` and must be JSON. A Vercel preview has another address, so it can show pages but can't sign in.

## 28. Limits on guessing, counted in the database (30 Dec 2026)

The server restarts often, so counters in its memory would be forgotten. In 15 minutes: 10 wrong passwords for a username, 30 from one internet address and 300 in total. In a day: 10 new accounts from one address and 50 in total. A visitor's address can be faked, which is why the other two exist.
The cost: somebody who knows a username can block it for 15 minutes. An unknown username takes as long as a wrong password and gives the same message, but the sign-up form has to say when a name is taken.

## 29. A recovery code instead of an email (30 Dec 2026)

It is shown once, only its hash is kept, and it works once. Every new password gives a new code and ends all other sessions, so an old piece of paper can't open the account.
Without the password and the code, the account is lost, also for us. The page says so before and after sign-up.

## 30. Sums for each minute, not averages (30 Dec 2026)

The first tables had whole averages. Rounded groups don't always add up to the total, and averages of minutes with different numbers of frames can't be combined. Now each minute has its number of frames and the sum of each group, and the database checks that they add up.
The new migration stops, and changes nothing, if a lesson table is not empty. Render then keeps the old version running.

## 31. A lesson stays in the browser's memory until Save (30 Dec 2026)

The report works without an account and while the API is asleep. A reload loses an unsaved lesson, because writing it to the browser's storage would leave class data on a shared computer.
The browser gives each lesson its ID when counting starts. If an answer gets lost and the browser saves again, the API finds the same ID and doesn't make a second lesson.

## 32. Which minutes to look at (30 Dec 2026)

At most three minutes, where the share facing the front is at least 10 points below the average of the same lesson. Minutes next to each other count as one. Nothing is said for lessons under 5 minutes, or about minutes with fewer than 5 frames.
We chose the 10 points ourselves; they are not measured. The page says "Look at minute 12" and that the numbers can't say why, because turned heads are often counted as facing the front.

## 33. Cut away what gives the answer away (30 Dec 2026)

The thermal pictures have the date, time and temperatures printed on them, and most emotions were recorded on their own dates. A model that only sees that strip is right for 62% of the pictures of unseen people, more than one that sees the face.
So everything printed is cut off, and the picture is cropped to the head. The crop was chosen after a rough test on the same 10 people, so the final score may be slightly too kind.

## 34. Test on people, not on pictures (30 Dec 2026)

One person is left out each time, 10 times, and the 95% range draws people. A random split of the pictures gives 94%, because the model then knows everybody in the test.
The plan and the rule for the page were pushed before the first full run. EfficientNet-B0 was dropped before any score was known, because it needed about 2.6 hours.

## 35. One fixed colour table for each style (30 Dec 2026)

Each colour style becomes grey with one table of 256 colours, made from the colour bars. The visitor picks the style, because other cameras don't print a bar in the same place.
The browser does the same steps in TypeScript, with whole-number rounding and no picture library, so it gives exactly the same pixels as Python. A test compares them.

## 36. When the page says "Not sure" (30 Dec 2026)

The limit is the lowest top score from which at least 60% of the answers on unseen people were right: 0.59 for the first model, and 0.53 for the second. We chose the 60% ourselves, before the scores were known.
A higher share would leave almost no answers, and a lower one would name emotions that are mostly wrong.

## 37. The thermal page uses WebAssembly only (30 Dec 2026)

It shares the download and start code with the class view, in its own worker. One small picture takes about 0.2 seconds without a graphics card, and that runtime is a smaller download.
The model comes at the first press of "Read the picture". Nothing from the page is saved or joined to a lesson.

## 38. Two self-portraits from Wikimedia Commons as samples (30 Dec 2026)

Both makers took a picture of themselves and chose a free licence. Two other pictures were left out because they may show a child, and one from NASA because the head is too small.
Nobody knows which emotion is right, and they come from other cameras, so they only show how the page works.

## 39. A network that already knew emotions (30 Dec 2026)

The first thermal model got 94% with a random split and 49% on new people. Of five ideas tried roughly outside this repo, only one helped: start from an EfficientNet-B0 that learned emotions from normal photos, and retrain its last blocks.
The recipe and the rule for replacing the model were pushed before the full test. It got 53%, 4 points more (95% range 2 to 6), and was better for 8 of 10 people.

## 40. The thermal model is for non-commercial research only (30 Dec 2026)

Its starting network learned from AffectNet, whose agreement allows only non-commercial research and education and says nothing about trained models. The terms are unclear, not forbidding, so we publish the model with that limit and outside the MIT License.
The first model had no such limit. That is the price of 4 points.

## 41. Read only the numbers from a `.pt` file (30 Dec 2026)

A `.pt` file can run code when it is opened. Our reader allows five harmless classes, turns every other one into an empty shell, and checks the hash of the file first.
The same answers as the maker's ONNX file show that nothing was lost.

## 42. One HTML file for each page (31 Dec 2026)

Search engines and chat apps read the HTML and don't run the site. So `pages-plugin.ts` writes one file for each page after the build, with its own title and description, and `vercel.json` sends each address to its file.
A framework that renders on a server would do the same, with much more to explain.

## 43. Rough tests are not on the site (31 Dec 2026)

Their code is not in this repo, so rule 4 does not allow their scores on the site or in the results file. They stay in the training README, marked as rough.

## 44. The README's scores are tested (31 Dec 2026)

The class view numbers were typed by hand before. `12_results.py` now writes them to a file, the site reads it, and a unit test compares the README with the results files.

## 45. The video is in the page, 2 pixels small (31 Dec 2026)

WebKit draws an empty picture from a video that is not part of the page, so Safari would have shown 0 heads for a full class. The video is now in the page while it is open, too small to see.
Before each count we also check that something was drawn. If not, the page says so and does not show a false 0.

## 46. Three emotions, and many more people (31 Dec 2026)

The model with 5 emotions learned from 10 people and knew them far better than new ones. The new one names only neutral, happy and surprised, and also learns from 112 people of the Tufts Face Database. It got 76% on new people, with 34% for guessing.
Three emotions are easier than five, so this is not simply "23 points better" than 53%. The Tufts terms allow only non-commercial research and don't mention trained models, so publishing the model is unclear, not forbidden. We say so in the model card.
