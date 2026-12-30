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

## The steps

You need [uv](https://docs.astral.sh/uv/). Run these in PowerShell, in this folder:

```powershell
uv sync --group train
uv run python 1_colour_tables.py   # One table of colours for each style
uv run python 2_prepare.py         # Prepares every picture, and makes contact sheets
uv run python 3_test.py main       # Also: strip, outside, random, zero
uv run python 4_results.py         # Writes model/results.json
uv run python 5_export.py          # Trains the final model and writes the ONNX file
```

`uv run pytest` tests the parts in `lib` without the dataset and without PyTorch.
