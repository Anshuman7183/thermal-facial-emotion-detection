# Results

Every number here was measured. The code that measured it is in this repo, except where a section says that something was checked by eye.

## Class view: speed and download

Measured on **30 December 2026** with [measure.ts](../apps/web/scripts/measure.ts).

- **Computer:** laptop with an Intel Core Ultra 5 225H (14 logical cores), built-in Intel graphics and 16 GB of memory, Windows 11
- **Browser:** Chrome 159.0.8154.113, without a visible window

### Time per frame

Plugged in, with the finished build served from the same laptop:

| | Graphics card (WebGPU) | Processor (WebAssembly, 4 threads) |
| --- | --- | --- |
| Small class, 1 look | **127 ms** (111 to 160) | **212 ms** (144 to 291) |
| Large class, 3 looks | **359 ms** (333 to 445) | **604 ms** (467 to 819) |
| Large room, 7 looks | **833 ms** (773 to 957) | **1371 ms** (1087 to 3696) |

Each number is the median of 20 frames after 3 warm-up frames, with the fastest and slowest in brackets. It covers everything for one full HD frame: copying it, running the model and counting. Other programs were open, and the processor was about a quarter busy right after the run.

The same laptop gave other numbers in two earlier runs that day, before Large room existed:

| | Small class, WebGPU | Large class, WebGPU | Small class, WebAssembly | Large class, WebAssembly |
| --- | --- | --- | --- | --- |
| On battery | 227 ms | 648 ms | 351 ms | 1012 ms |
| Plugged in, site on the Vercel preview | 126 ms | 452 ms | 178 ms | 591 ms |

So speed on one computer can differ by almost two times. Battery power is the likely reason, but this was not tested on its own. In all of these runs, the median time stayed under the 2 seconds between two frames.

### Download and start

Measured on the Vercel preview, over the laptop's own internet connection, one time each:

| | Graphics card (WebGPU) | Processor (WebAssembly) |
| --- | --- | --- |
| Download on a first visit, compressed | 19.7 MB | 16.7 MB |
| Getting ready, with that download | 8.0 s | 1.9 s |

The download covers the model, ONNX Runtime and the worker.

## Class view: is it right?

Measured on **30 December 2026** with [9_test.py](../training/looking-down/9_test.py), on commit `d3aad13`. The test ran once. The model, its threshold and the script were in that commit before anyone compared them with the marks.

**In short:** most heads that face the front are counted right. Turned heads often are not. Our own "looking down" model did not pass the rule we had set before the test, so it is not on the page.

### How it was tested

- **Pictures:** still pictures from one set of real school classrooms in China ([SCB-Dataset](DATA.md#datasets)). Other rooms and cameras can give other results.
- **Heads:** 444 heads drawn by chance from 12 videos, 37 from each. Our model never saw these videos in training. Heads under 18 pixels wide were left out: 3% of the heads found.
- **Marks:** made by hand by Anshuman, without seeing any answer of a model. 21 heads could not be told, so the scores are for the other 423.
- **How steady the marks are:** 40 heads were shown a second time without saying so. 90% got the same mark, and 95% the same answer to "looking down or not".
- **The page's answers:** from a Python copy of the site's rules, with Large class. The place of the board was set by eye for each picture, before the marks were opened.
- **95% range:** made by drawing whole videos again and again, because heads in one video look alike.

### The new model: looking down

| | Result | 95% range |
| --- | --- | --- |
| Heads answered right | **78%** | 72 to 84% |
| Always answering "not down" | 70% | |
| Lowered heads that it finds | **57%** | 40 to 70% |
| Its "down" answers that are right | **66%** | 47 to 80% |

126 heads were marked as down, and the model called 109 heads down. Its AUC is 0.80: 0.5 is guessing and 1 is perfect.

**The rule, fixed before the test:** at least 65% of the "down" answers are right, at least 65% of the lowered heads are found, and the model is right more often than always guessing. The first and the last part were met. The second was not, so **the rule was not passed**, and the page still counts the way it did before.

On the [validation videos](../training/looking-down/RUNS.md) the same model was right for 87% of the heads and found 79% of the lowered ones. Two things differ in the test: the rooms are new, and Anshuman made the marks, not Claude (an AI), who made all the hand marks for training and validation. We did not test which of the two matters more.

**By video.** The last two columns are the share of heads looking down, by the marks and by the model.

| Video | Heads | Right | Always the most common answer | Down by hand | Down by the model |
| --- | --- | --- | --- | --- | --- |
| 4 | 36 | 81% | 78% | 22% | 14% |
| 5 | 30 | 87% | 90% | 10% | 10% |
| 17 | 37 | 81% | 78% | 22% | 14% |
| 19 | 37 | 81% | 76% | 24% | 22% |
| 20 | 32 | 84% | 72% | 72% | 69% |
| 21 | 37 | 81% | 57% | 43% | 30% |
| 33 (best) | 37 | 95% | 92% | 8% | 3% |
| 50 | 35 | 69% | 83% | 17% | 20% |
| 133 | 36 | 75% | 83% | 17% | 14% |
| 137 (worst) | 37 | 51% | 57% | 43% | 49% |
| 141 | 33 | 79% | 64% | 64% | 61% |
| 145 | 36 | 81% | 81% | 19% | 11% |

The shares for a whole class are closer than the answers for single heads, because missed and false ones partly cancel out. They differ by 0 to 13 points.

**By head size.**

| Head width in the picture | Heads | Right | Always the most common answer | Lowered heads found | "Down" answers right |
| --- | --- | --- | --- | --- | --- |
| 18 to 29 pixels | 90 | 80% | 70% | 59% | 70% |
| 30 to 59 pixels | 222 | 83% | 69% | 66% | 75% |
| 60 pixels or more | 111 | 68% | 72% | 35% | 42% |

**What it gets wrong,** from looking at all 91 wrong heads:

- **Missed, 54 heads.** About 4 in 10 are seen from behind, often with long hair, where the model has no face to go by. Most of the others show the face, and many of them are only a little lowered.
- **False, 37 heads.** 28 of them were marked as turned away. Most of these lean over a desk or look sideways at a neighbour. Two are large hats seen from behind.

### All groups on the page

How often each mark got each answer. **This is what the page does today:**

| Mark by hand | Facing the front | Turned away | Can't tell | Heads |
| --- | --- | --- | --- | --- |
| Facing the front | **172** | 6 | 6 | 184 |
| Turned away | 71 | **37** | 5 | 113 |
| Looking down | 91 | 23 | 12 | 126 |
| Can't tell | 2 | 6 | **13** | 21 |

- 93% of the heads that face the front are counted as such.
- **Only 33% of the turned heads are counted as turned away.** 63% are counted as facing the front.
- 72% of the lowered heads are counted as facing the front, because the page has no group for them.
- So **the page counts too many heads as facing the front:** 334 of these 423, and 184 by hand.

With the new model, which is not on the page:

| Mark by hand | Facing the front | Looking down | Turned away | Can't tell | Heads |
| --- | --- | --- | --- | --- | --- |
| Facing the front | **165** | 9 | 5 | 5 | 184 |
| Looking down | 46 | **72** | 5 | 3 | 126 |
| Turned away | 57 | 28 | **25** | 3 | 113 |
| Can't tell | 0 | 6 | 5 | **10** | 21 |

The page and the marks would then agree for 62% of the 423 heads, and today for 49%. We did not tune any group on these pictures, because then they could not be a test any more.

### Heads found, missed and false

One picture from each of the 12 test videos, counted with [11_heads_found.py](../training/looking-down/11_heads_found.py). Anshuman saw the boxes of all three class sizes together, and clicked the ones that are not a head and the heads without a box.

| Class size | Heads | Found | Missed | False |
| --- | --- | --- | --- | --- |
| Small class | 354 | 319 (90%) | 35 | 14 |
| Large class | 354 | 342 (97%) | 12 | 34 |
| Large room | 354 | 342 (97%) | 12 | 65 |

- **The false heads are a real weakness.** Most of them are reflections in a mirror or a window at the back of three rooms: 18 of the 34 in Large class, and 46 of the 65 in Large room. The others are things like a hand, a badge, a drawing on the board, or a second box on one head.
- **Large room gave no gain here:** as many heads as Large class, and almost twice as many false ones.
- **Don't read "Found" as the share of all heads in the room.** It is too high. Some heads that no class size finds were not clicked, such as a few large ones at the bottom edge. And the 8 heads that were clicked as missed are all on reflections. So the table compares the three sizes with each other, and not more.
- These pictures were marked after the test had run, because the first time they were saved without being looked at. The model, its threshold and the test script did not change.

### The lecture hall sample

A check by eye, not a score. In a few frames of the [Full lecture hall](DATA.md#sample-clips-on-the-site) clip, about 45 people can be seen, and the page counted 38 to 43, with no false head. On the live site, 12 frames one after another gave 38 to 42. One very close head at the bottom edge, seen from behind, was missed in all 12. The counts by direction were not checked.

### The size of the model file

The scores are from [8_export.py](../training/looking-down/8_export.py) on the 344 validation heads. The times are for 40 heads together in Chrome, from [try-model.ts](../apps/web/scripts/try-model.ts):

| File | Size | AUC | Right | WebGPU | WebAssembly |
| --- | --- | --- | --- | --- | --- |
| Full | 6.4 MB | 0.927 | 87.2% | 38 ms | 336 ms |
| **FP16, half precision (chosen)** | **3.4 MB** | 0.927 | 87.2% | 26 ms | 285 ms |
| INT8, dynamic | 1.6 MB | 0.604 | 69.5% | 732 ms | 338 ms |
| INT8, static | 1.8 MB | 0.515 | 59.0% | 808 ms | 369 ms |

For FP16, the answers in Chrome and in Python differ by 0.011 at most.

## Thermal emotion: is it right?

Measured on **31 December 2026** with [10_three_test.py and 11_three_results.py](../training/thermal-emotion). The [plan and the rule](../training/thermal-emotion/README.md#the-third-recipe-three-emotions-and-many-more-people) were pushed in commit `aeade37`, before the run. Every number is under `three` in [results.json](../training/thermal-emotion/model/results.json), and the site reads that file.

**In short:** with **3 emotions** (neutral, happy, surprised), the model was right for **76%** on people it had never seen. Always giving the same answer gets **34%**. Three emotions are easier than five, so this can't be compared directly with the 53% of the model before it.

| | People | Pictures | Right | 95% range | Guessing | Macro F1 |
| --- | --- | --- | --- | --- | --- | --- |
| **Both together** | 122 | 1690 | 76% | 72 to 80% | 34% | 0.71 |
| Mendeley (Egypt) | 10 | 1356 | 70% | 63 to 77% | 35% | 0.70 |
| Tufts (USA) | 112 | 334 | 76% | 72 to 81% | 34% | 0.76 |
| Warning: without the face, both | 122 | 1690 | 34% | 32 to 35% | 34% | 0.32 |
| Warning: without the face, Mendeley | 10 | 1356 | 32% | 28 to 36% | 35% | 0.32 |
| Warning: without the face, Tufts | 112 | 334 | 34% | 32 to 36% | 34% | 0.33 |

- **Test:** 10 parts, each without 1 Mendeley person and about 11 Tufts people. "Right" is the share for each person, averaged over people. Ranges are made by drawing people.
- **"Without the face"** is the cheating check. Mendeley pictures show only what is outside the head, and Tufts pictures only their average and contrast.
- **The rule for the page was passed:** the range starts at 72%, above 34%. The model beats guessing for 10 of the 10 Mendeley people (8 needed), and for the Tufts people together.
- **"Not sure" never appears now.** The same rule as before gives a limit of 0.20, because all answers together are already right for 71% of the pictures (60% needed). The highest of three scores is always at least a third. The rule was not changed after the score.

**What it mixes up.** Every picture counts the same here, and most are from Mendeley.

| Acted | Neutral | Happy | Surprised | Right |
| --- | --- | --- | --- | --- |
| Neutral | **400** | 87 | 92 | 69% |
| Happy | 124 | **384** | 51 | 69% |
| Surprised | 92 | 40 | **420** | 76% |

**The 10 Mendeley people**

| Person | Right | Guessing |
| --- | --- | --- |
| 1 | 69% | 34% |
| 2 | 66% | 34% |
| 3 | 68% | 34% |
| 4 | 77% | 34% |
| 5 | 46% | 40% |
| 6 | 83% | 40% |
| 7 | 81% | 37% |
| 8 | 56% | 35% |
| 9 | 82% | 34% |
| 10 | 73% | 41% |

**The file.** FP16 is kept only if no answer changes, on all 1,690 pictures.

| File | Size | Same answer as PyTorch | Largest difference in a score |
| --- | --- | --- | --- |
| **FP32 (chosen)** | 16.6 MB | 100.00% | 0.000006 |
| FP16 | 8.6 MB | 99.94% | 0.021396 |

### Our model with five emotions

Measured on **30 December 2026** with [8_photo_test.py and 4_results.py](../training/thermal-emotion). The [recipe and the rule](../training/thermal-emotion/README.md#the-second-recipe) were pushed in commit `842015a`, before the full run. Every number is in [results.json](../training/thermal-emotion/model/results.json), and the site reads that file.

**In short:** on people it had never seen, the model was right for **53%** of the pictures. Always guessing the most common emotion gets **21%**. Our first model got 49%.

- **Pictures:** 2,274 pictures of 10 people, with five acted emotions ([dataset](DATA.md#datasets)). 211 of the 2,485 were left out, because we could not tell for certain who is in them.
- **Test:** leave one person out, 10 times. The 95% ranges are made by drawing people again and again, not pictures.

| | Right | 95% range | Macro F1 | Better than guessing |
| --- | --- | --- | --- | --- |
| **This model** | **53%** | 46% to 60% | 0.53 | 10 of 10 |
| Our first model | 49% | 42% to 56% | 0.48 | 10 of 10 |
| Warning: only the printed strip (first network) | 62% | 45% to 77% | 0.62 | 8 of 10 |
| Warning: only the area outside the head | 21% | 19% to 24% | 0.21 | 4 of 10 |

With a **random split**, so with the same people on both sides, it got 91%. That is a warning too: it says nothing about a new person. For the first model it was 94%.

**The rule for replacing the first model, fixed before the test. It was passed:**

- It passes the rule for the page: better than guessing for 10 of 10 people (8 needed), and the range starts at 46%, above 21%.
- It is better on average: by 4 points, with a 95% range of 2 to 6.
- It is better for 8 of the 10 people (7 needed). Person 5 has the same score, and person 1 is 1 point worse.

**By person.** "Guessing" is the share of that person's own most common emotion.

| Person | Pictures | This model | First model | Points | Guessing | Only outside the head |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 232 | 39% | 40% | −1 | 21% | 18% |
| 2 | 223 | 39% | 35% | +4 | 22% | 17% |
| 3 | 227 | 61% | 60% | +1 | 21% | 22% |
| 4 | 225 | 56% | 46% | +10 | 20% | 31% |
| 5 | 223 | 33% | 33% | 0 | 24% | 17% |
| 6 | 221 | 67% | 66% | +1 | 24% | 23% |
| 7 | 241 | 64% | 57% | +7 | 23% | 25% |
| 8 | 241 | 54% | 52% | +2 | 22% | 24% |
| 9 | 237 | 65% | 58% | +7 | 23% | 20% |
| 10 | 204 | 50% | 42% | +9 | 23% | 18% |

**What it mixes up.** Each row is one acted emotion, and each column an answer.

| Acted | Natural | Happy | Sad | Angry | Surprise | Right |
| --- | --- | --- | --- | --- | --- | --- |
| Natural | **184** | 41 | 106 | 102 | 35 | 39% |
| Happy | 30 | **315** | 20 | 54 | 29 | 70% |
| Sad | 127 | 58 | **132** | 96 | 42 | 29% |
| Angry | 101 | 21 | 54 | **261** | 26 | 56% |
| Surprise | 34 | 33 | 25 | 34 | **314** | 71% |

Natural got better, from 25% to 39%. Sad stayed at 29%, and angry got a little worse. A sad face is called natural almost as often as sad.

**Outside the head** the model can no longer be told from guessing. The first model was a little above it.

**"Not sure".** The page names an emotion from a top score of 0.53 on, chosen with the same rule as before. 75% of the pictures get an answer, and 60% of those are right. The limit was chosen on the same answers, so this is slightly too kind.

**Where it looks.** Averages of Grad-CAM on unseen people: the lower half of the picture for surprise and happy, and the middle for angry. For natural most of it is in the middle and below. **For sad, a fifth is in the top left corner, which is not the face.**

**Read with care:** this recipe was chosen from several attempts on the same 10 people, so 53% may be slightly too kind. A clean check needs new people. The file on the site is trained on all 10 people, so it has no score of its own.

#### Its file and its speed

| File | Size | Same answer as PyTorch, all 2,274 pictures | Largest difference in a score |
| --- | --- | --- | --- |
| **FP32 (chosen)** | **16.6 MB** | 100% | 0.000007 |
| FP16 | 8.6 MB | 99.87%: 3 answers changed | 0.022 |

The rule was to keep FP32 if FP16 changes any answer. The first model was a 3.4 MB file.

On the laptop described above, plugged in, in Chrome 159 with WebAssembly, an answer takes a median of **0.16 seconds** (0.13 to 0.18, 20 times), from pressing the button. It covers making the picture grey, running the model and showing the result, for a 640 by 480 picture. Measured with [measure-thermal.ts](../apps/web/scripts/measure-thermal.ts) and the finished build on the same laptop. The first model took 0.23 seconds on battery power, so the two times can't be compared.

The first answer downloads the model and ONNX Runtime: about 19 MB, compressed. It was 6.7 MB with the first model.

### Our first thermal model

No longer on the site. Its numbers are kept here, and under `other` in the results file.

Measured on **30 December 2026** with [3_test.py and 4_results.py](../training/thermal-emotion). The [plan](../training/thermal-emotion/README.md#the-plan) was pushed in commit `5ad2514`, before the first full run. 

**In short:** on people it had never seen, the model was right for **49%** of the pictures. Always guessing the most common emotion gets **21%**. It is better than guessing, but often wrong.

- **Pictures:** 2,274 pictures of 10 people, with five acted emotions ([dataset](DATA.md#datasets)). 211 of the 2,485 were left out, because we could not tell for certain who is in them.
- **Test:** leave one person out, 10 times. The 95% range is made by drawing people again and again, not pictures.

| | Right | 95% range | Macro F1 | Better than guessing |
| --- | --- | --- | --- | --- |
| **Main model, the head only** | 49% | 42% to 56% | 0.48 | 10 of 10 |
| Warning: only the printed strip | 62% | 45% to 77% | 0.62 | 8 of 10 |
| Warning: only the area outside the head | 26% | 22% to 30% | 0.26 | 5 of 10 |
| Comparison: small network trained from zero | 23% | 20% to 27% | 0.23 | 4 of 10 |

A fourth model was tested on a **random split**, so with the same people on both sides. It got 94%. That is a warning too: it says nothing about a new person.

**The rule, fixed before the test:** better than guessing for at least 8 of the 10 people, and the low end of the range above the guess score. **It was passed,** with 10 of 10 people and 42% against 21%. 

**What the warnings say:**

- The printed date, time and temperatures say more about the emotion than the face does, because most emotions were recorded on their own dates. That is why they are cut off.
- Outside the head the score is far below the main one, but a little above guessing. So the room or the clothes may help the model slightly.

**By person.** "Guessing" is the share of that person's own most common emotion.

| Person | Pictures | Right | Guessing | Only the strip | Only outside the head |
| --- | --- | --- | --- | --- | --- |
| 1 | 232 | 40% | 21% | 13% | 25% |
| 2 | 223 | 35% | 22% | 17% | 21% |
| 3 | 227 | 60% | 21% | 56% | 21% |
| 4 | 225 | 46% | 20% | 83% | 36% |
| 5 | 223 | 33% | 24% | 83% | 23% |
| 6 | 221 | 66% | 24% | 70% | 34% |
| 7 | 241 | 57% | 23% | 85% | 32% |
| 8 | 241 | 52% | 22% | 82% | 30% |
| 9 | 237 | 58% | 23% | 77% | 19% |
| 10 | 204 | 42% | 23% | 53% | 17% |

**What it mixes up.** Each row is one acted emotion, and each column an answer.

| Acted | Natural | Happy | Sad | Angry | Surprise | Right |
| --- | --- | --- | --- | --- | --- | --- |
| Natural | **119** | 58 | 80 | 175 | 36 | 25% |
| Happy | 37 | **306** | 15 | 60 | 30 | 68% |
| Sad | 76 | 58 | **134** | 104 | 83 | 29% |
| Angry | 89 | 22 | 29 | **280** | 43 | 60% |
| Surprise | 42 | 21 | 40 | 60 | **277** | 63% |

A natural face is called angry more often than natural.

**"Not sure".** The page names an emotion from a top score of 0.59 on. That is the lowest limit from which at least 60% of the answers on unseen people were right: 59% of the pictures get an answer, and 60% of those are right. The limit was chosen on the same answers, so this is slightly too kind.

**Where it looks.** Averages of Grad-CAM on unseen people: around the mouth for happy, on the cheeks for sad, and in the middle of the face for angry. For natural they are spread out. For surprise, a part is in the two top corners, which are not the face.

**Read with care:** the head crop was chosen after a rough test on these same 10 people, so 49% may be slightly too kind.

## Measure it again

In PowerShell, in `apps/web`:

```powershell
pnpm build
pnpm preview --port 4173

# In a second window
node scripts/measure.ts
node scripts/measure-thermal.ts
```
