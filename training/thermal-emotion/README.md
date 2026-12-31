# The thermal emotion model

A small PyTorch model that sees one head in a thermal picture and gives a score to five acted emotions: natural, happy, sad, angry and surprise. The website and the API don't need anything in this folder.

## The data stays outside the repo

The pictures show real people. The dataset, the prepared pictures, the contact sheets and the answers are in one folder beside the repo (`thermal-facial-data/thermal-emotion`). Set `THERMAL_EMOTION_DATA` to use another folder. Never put anything from it in Git or online.

Download the [Comprehensive Facial Thermal Dataset](https://data.mendeley.com/datasets/8885sc9p4z/1) and unpack two of its `.rar` files. `tar` in Windows 11 opens them.

- `Facial emotion.rar` into the folder `emotion`
- `Face recognetion.rar` into the folder `people`

What we found in it:

- 2,485 emotion pictures of 240 by 320 pixels, in 5 emotions and 5 colour styles.
- The emotion folders don't say who is in a picture. The same files are also in the folders of 10 people, so we match them by their hash. 209 pictures are in no person's folder. Two more are in the folders of two people. **These 211 are not used**, which leaves 2,274.
- Twelve pictures are in the folder of the wrong colour style. We read the style from the colour bar in the picture.
- **The pictures give the answer away.** The date, time and temperatures are printed on them, and most emotions were recorded on their own dates.
- Most heads are seen from the side, and all 10 people seem to be men.

## What the model sees

[`lib/prepare.py`](lib/prepare.py) does this for every picture. The website repeats it.

1. Cut away everything printed: rows 0 to 45 and columns 190 to 239.
2. Turn the five colour styles into one grey picture, where brighter is warmer. Each style has one fixed table of 256 colours, made from the colour bars.
3. Fill the aiming cross from the pixels around it.
4. Crop to the head: take the largest warm area, start at its top, and measure its width between the forehead and the mouth. Keep 1.3 widths across and about 1.5 down. In 2 pictures no head was found, so the whole cut picture is used.
5. Fill the crop to a square with its own average, and change it to 160 by 160 pixels.

**The head crop was chosen after a rough test on these same 10 people.** So the final score may be slightly too kind.

## The plan

Written and pushed before the first full run. It does not change after the scores are known.

1. **Main model: MobileNetV3-small,** trained before on ordinary pictures (ImageNet) and fine-tuned here. This is the result that we report, whatever it is. 12 epochs, batches of 32, AdamW, a highest learning rate of 0.001, weight decay 0.05, label smoothing 0.1, seed 0. Random turns up to 12 degrees, shifts up to 6%, zoom up to 12%, brightness and left-right flips. The number of epochs is fixed, so no unseen person decides when to stop.
2. **Main test: leave one person out, 10 times.** We report the accuracy, the macro F1, the score of each person, the confusion matrix, and a 95% range made by drawing people again and again, not pictures. Next to it is the guess score: always giving the most common emotion.
3. **Three checks for cheating,** with the same network and recipe. They are warnings, never our result.
   - `strip`: only the printed strip at the top. Tested on left-out people. Not flipped, because mirrored text is not text.
   - `outside`: only the area outside the head, with the head blacked out. Tested on left-out people. The place and size of the black box can still say something.
   - `random`: the head, but with a random split of the pictures. The same people are then on both sides.
4. **Comparison only: a small network trained from zero.** It does not replace the main model, even if it scores higher. EfficientNet-B0 was also planned. We measured its speed first: it needs about 2.6 hours on this laptop, and the whole plan may take 90 minutes, so it was dropped before any score was known.
5. **The rule for the page.** The model may name an emotion only if it beats guessing for at least 8 of the 10 people, and the low end of the 95% range is above the guess score. For one person, "guessing" is the share of that person's own most common emotion, which is the hardest guess to beat. If it fails, the page shows the study and its score, without naming emotions.
6. **"Not sure".** The page needs the lowest top score from which at least 60% of the answers on unseen people are right, with at least 10% of the pictures above it. If there is none, it answers only for the 10% with the highest scores. The limit is chosen on the same answers that are reported, so its own score is slightly too kind.
7. **The final model** is trained on all 10 people with the same recipe. That exact file has no score of its own. The score belongs to the recipe.

Two networks were timed on one part of the test before this plan was written. Their scores were not printed.

## What came out of the first plan

All numbers are in [`model/results.json`](model/results.json), now under `other`. They were written by `4_results.py` on 30 December 2026. The plan above was not changed. The code that made that model's file is in commit `ae03f5b`.

| | Right on unseen people | 95% range | Guessing |
| --- | --- | --- | --- |
| **Main model, the head only** | **49%** (macro F1 0.48) | 42 to 56% | 21% |
| Check: only the printed strip | 62% | 45 to 77% | 21% |
| Check: only the area outside the head | 26% | 22 to 30% | 21% |
| Check: random split, so *not* unseen people | 94% | 92 to 96% | 21% |
| Comparison: small network from zero | 23% | 20 to 27% | 21% |

- **The rule was passed.** The main model beats guessing for 10 of the 10 people, and the range starts above the guess score. People differ a lot: from 33% (person 5) to 66% (person 6).
- **The printed strip says more about the emotion than the face does.** That is why it is cut off.
- **A random split would have given 94%.** It tests people that the model already knows, so it says nothing about a new person.
- **Outside the head** the score is far below the main one, but a little above guessing. So the room or the clothes may help the model slightly.
- **"Natural" is weak.** It is called angry more often (175 pictures) than natural (119).
- **"Not sure":** the page answers from a top score of 0.59. On unseen people that is 59% of the pictures, and 60% of those answers are right.

**Does it look at the face?** Mostly, by the Grad-CAM averages on unseen people. For happy they are strongest around the mouth, for sad on both cheeks, and for angry in the middle of the face. For natural they are spread out, with most at the top of the head. For surprise a part lies in the two top corners, **which are not the face**. The maps are only 5 by 5 blocks, so they can't show more detail.

**The file:** FP16, 3.4 MB. Its answers were the same as PyTorch's for all 569 pictures compared, and no score differed by more than 0.016. The FP32 file is 6.4 MB.

## The second recipe

Written and pushed before its full run, on 30 December 2026. It does not change after a score is known, and no other seed is tried.

The first model does not carry over well to new people: 94% with a random split, and 49% on people that it had never seen. Five changes were tried in a rough test outside this repo, always leaving one person out. **The code of those rough tests is not here, so their scores can't be checked.** That is why they are not on the site or in the results file.

| Change | Rough score on unseen people |
| --- | --- |
| Train only the last layers of MobileNetV3 | 45% |
| Teach the network to ignore who the person is | 48% |
| Stronger random changes and erased blocks | 48% |
| A network that already learned emotions from normal photos, not retrained, with a simple classifier | 47% |
| **The same network, with its last blocks retrained** | **56%**, better for 9 of 10 people |

Only the last one is built and tested here. **It was chosen from several attempts on the same 10 people, so its score may be slightly too kind. A clean check needs new people.**

1. **The network:** [`enet_b0_8_best_afew`](https://github.com/HSE-asavchenko/face-emotion-recognition), an EfficientNet-B0 trained on faces and on the AffectNet emotion photos. [`lib/photos.py`](lib/photos.py) checks its hash and reads only the numbers from it, because a `.pt` file can run code. `7_check_photos.py` compares it with the maker's ONNX file: no answer differs by more than 0.000002.
2. **What it sees:** the same grey pictures of 160 by 160 as before. Each gets the same average and contrast, is resized to 192 by 192, and is repeated in three channels.
3. **Frozen:** everything up to and including `blocks[4]`, always in eval mode. That part runs once, for the plain picture and for 8 changed copies: turns up to 15 degrees, shifts up to 8%, zoom up to 18%, brightness 0.35, and flips.
4. **Retrained:** `blocks[5]`, `blocks[6]`, `conv_head`, `bn2`, and a new last layer for the 5 emotions, with dropout 0.3. 8 epochs, batches of 32, AdamW with weight decay 0.05. The highest learning rate is 0.0003 for the old layers and 0.002 for the new one, in one cycle with a 15% warm-up. Label smoothing 0.1, seed 0. Each time, one of the 8 copies is taken by chance.
5. **The score** uses the plain picture only, and the same scoring code as before.
6. **Two checks for cheating** again: only the area outside the head, and the random split. The result for the printed strip stays as it is.
7. **The rule for replacing the first model:** the new one passes the page rule above, it is better on average, and it is better for at least 7 of the 10 people. If not, the first model stays on the page and this is published as a finding. The 95% range of the difference is made by drawing people.
8. **"Not sure"** is chosen again with the same rule. The final model is trained on all 10 people.

## What came out of the second recipe

The recipe above was not changed, and it ran once, with one seed. The scores were counted when all parts were done.

| | Right on unseen people | 95% range | Guessing |
| --- | --- | --- | --- |
| **The new model** | **53%** (macro F1 0.53) | 46 to 60% | 21% |
| The first model | 49% (macro F1 0.48) | 42 to 56% | 21% |
| Check: only the area outside the head | 21% | 19 to 24% | 21% |
| Check: random split, so *not* unseen people | 91% | 87 to 94% | 21% |

- **The rule was passed, so it replaces the first model.** It beats guessing for 10 of 10 people. It is better than the first model for 8 of 10, by 4 points on average (95% range 2 to 6).
- **That is less than the 56% of the rough test.** It may still be slightly too kind, for the reason above.
- **It still knows people better than emotions:** 91% against 53%.
- **Outside the head** it can't be told from guessing.
- **"Sad" is weak:** 29% right, and called natural almost as often. For sad, a fifth of the Grad-CAM map is in the top left corner, which is not the face.
- **"Not sure":** the page answers from a top score of 0.53. That is 75% of the pictures, and 60% of those answers are right.

**The file:** FP32, 16.6 MB. Its answers are the same as PyTorch's for all 2,274 pictures. FP16 would be 8.6 MB, but it changed 3 answers, so it was not used.

**Licence:** the model file is for non-commercial research only ([why](../../docs/MODEL-CARD.md#licence)).

## The third recipe: three emotions and many more people

Written on 31 December 2026, before the dataset was here and before any score. It does not change after a score is known, and no other seed is tried.

**Tufts is back** (31 December 2026, still before any score). The lab's site did not open for a while, and now it does. The set has 112 people and 334 pictures of these three emotions. There is no neutral picture of person 1 and no smile of person 31. Every picture is a grey head of 161 by 161 pixels, and in all of them the face is brighter than the background. Because the size is always the same, the check for Tufts really shows only average and contrast.

The second model knows its 10 people far better than new ones. So this one names only **neutral, happy and surprised**, and also learns from the [Tufts Face Database](https://github.com/kpvisionlab/Tufts-Face-Database): about 112 people in front of another thermal camera.

1. **Pictures.** From Mendeley: natural, happy and surprise, of the same 10 people. From Tufts: 1 neutral, 2 smile and 4 shocked, from its own folder of heads cropped by hand (`TD_IR_EMOTIONS_CROPPED`). Eyes closed and sunglasses are not used. The person and the expression come from the file names.
2. **What it sees:** the same as before, a grey head of 160 by 160 pixels where warmer is brighter. Tufts gets its own first step, because its camera and picture size are different. The Tufts heads are already cropped, so they are not cropped again.
3. **Recipe:** the second one, with 3 answers: 8 epochs, seed 0. Half of each batch comes from each dataset, and inside each half every person is drawn equally often. An epoch has as many batches as the training pictures fill.
4. **Main test:** all people in 10 parts, each with 1 Mendeley person and about 11 Tufts people. Nobody is on both sides.
5. **Main score:** the share of right answers for each person, averaged over all people. Beside it: the guess score (always the same answer, counted in the same way), a 95% range made by drawing people, macro F1, the confusion matrix, and the score for each dataset alone.
6. **One check for cheating:** the same recipe with only the area outside the head. The cropped Tufts pictures have no such area, so for them the model sees only four plain bands: width, height, average and contrast.
7. **The rule for the page:** the low end of the range is above the guess score, and the model beats guessing for at least 8 of the 10 Mendeley people and for the Tufts people together. If not, the second model stays on the page and this is published as a finding.
8. **"Not sure"** is chosen with the same rule as before. The final model is trained on all people.

Three emotions are easier than five, so this score can't be compared directly with the 53% above.

**An earlier rough test:** Anshuman reports about 76% from a rough test made before this one, outside this repo. Its code and its details are not here, so that number can't be checked and is not a result.

The batches, the scores and the rule are in [`lib/three.py`](lib/three.py), with tests on made-up people.

### What came out of the third recipe

**76% with 3 emotions** (95% range 72 to 80%), and guessing gets 34%. Mendeley alone: 70%, guessing 35%. Tufts alone: 76%, guessing 34%. Without the face: 34%. The rule was passed, so this model is on the page. All tables are in [RESULTS.md](../../docs/RESULTS.md#thermal-emotion-is-it-right).

## The steps

You need [uv](https://docs.astral.sh/uv/). Run these in PowerShell, in this folder:

```powershell
uv sync --group train
uv run python 1_colour_tables.py   # One table of colours for each style
uv run python 2_prepare.py         # Prepares every picture, and makes contact sheets
uv run python 3_test.py main       # Also: strip, outside, random, zero
uv run python 7_check_photos.py    # Compares our copy of the photo network with the maker's ONNX file
uv run python 8_photo_test.py    # The second recipe and its two checks, about an hour
uv run python 4_results.py         # Writes model/results.json
uv run python 5_export.py          # Trains the final model and writes the ONNX file
uv run python 9_three_prepare.py   # Puts Mendeley and Tufts together
uv run python 10_three_test.py     # The third recipe and its check
uv run python 11_three_results.py  # Adds its scores to model/results.json
uv run python 5_export.py three      # Trains the final model with three emotions
uv run python 6_browser_numbers.py # Copies the results to the site, with numbers for its tests
```

For the second recipe, put `enet_b0_8_best_afew.pt` and the `.onnx` file of the same name in `thermal-facial-data/enet-download`. The answers of the frozen part take 660 MB for each view, in the folder `fronts`. Delete them at the end.

`uv run pytest` tests the parts in `lib` without the dataset and without PyTorch.
