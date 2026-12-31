# Model cards

We trained two models. The site uses the first one. The second did not pass its test.

1. [Thermal emotion](#model-card-thermal-emotion)
2. [Looking down](#model-card-looking-down)

## Model card: thermal emotion

A small model that sees one head from a thermal picture and gives a score to three **acted** emotions: neutral, happy and surprised. **On people it had never seen, it was right for 76%. Always giving the same answer gets 34%.**

It is our third model. The one before it named five emotions, and got 53% with 21% for guessing. Three emotions are easier than five, so the two scores can't be compared directly.

| | |
| --- | --- |
| File | [`thermal-emotion-6c751c4f.onnx`](../training/thermal-emotion/model/thermal-emotion-6c751c4f.onnx), 16,580,025 bytes, ONNX, FP32 |
| Network | EfficientNet-B0, about 4 million weights. Everything after `blocks[4]` was retrained here |
| Input | A grey square of 160 by 160 pixels with one head, where brighter is warmer. The file itself evens the contrast and resizes to 192 by 192 |
| Output | Three scores that add up to 1. The page names the highest one |
| Made by | Anshuman Anand Nayak, with Claude (an AI), 31 December 2026 |
| Licence | **Non-commercial research only.** The MIT License of the code does not cover it. See below |

### What it is for

Research and learning: to show what a model can and can't read from a thermal picture of a face. It is on the [Thermal close-up page](https://thermal-facial-emotion-detection.vercel.app/thermal-close-up).

### What it must not be used for

- Judging students, patients, workers or anyone else. A face doesn't prove a feeling.
- Emotion recognition at school or at work. The [EU AI Act, Article 5](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-5) bans it, except for medical or safety reasons.
- Any decision about a person.
- Anything commercial.

### The data

- **[Comprehensive Facial Thermal Dataset](DATA.md#datasets):** 1,356 pictures of natural, happy and surprise, of 10 people. All seem to be men, and most heads are seen from the side.
- **[Tufts Face Database](DATA.md#datasets):** 334 pictures of neutral, smile and shocked, of 112 people: 74 women and 38 men, from 4 to 70 years old. The heads were cropped by hand by the lab.

The starting network, `enet_b0_8_best_afew` from [EmotiEffLib](https://github.com/HSE-asavchenko/face-emotion-recognition), learned before from VGGFace2 (faces) and AffectNet (photos of emotions). We never had those photos.

### Results

All 122 people were put in 10 groups, and each group was left out of the training once. Every person counts the same. The [plan and the rule](../training/thermal-emotion/README.md#the-third-recipe-three-emotions-and-many-more-people) were pushed before the full run. All tables are in [RESULTS.md](RESULTS.md#thermal-emotion-is-it-right).

| | People | Pictures | Right | 95% range | Guessing | Macro F1 |
| --- | --- | --- | --- | --- | --- | --- |
| **Both together** | 122 | 1690 | 76% | 72 to 80% | 34% | 0.71 |
| Mendeley (Egypt) | 10 | 1356 | 70% | 63 to 77% | 35% | 0.70 |
| Tufts (USA) | 112 | 334 | 76% | 72 to 81% | 34% | 0.76 |
| Warning: without the face, both | 122 | 1690 | 34% | 32 to 35% | 34% | 0.32 |
| Warning: without the face, Mendeley | 10 | 1356 | 32% | 28 to 36% | 35% | 0.32 |
| Warning: without the face, Tufts | 112 | 334 | 34% | 32 to 36% | 34% | 0.33 |

It beats guessing for 10 of the 10 Mendeley people. **This exact file has no score of its own.** It was trained on everybody, so nobody is left to test it on.

### Weak points

- **It only knows three emotions.** A sad or angry face still gets one of the three. The "Not sure" rule gave a limit of 0.20, which the highest of three scores is never under, so the page always names an emotion.
- **The score may be slightly too kind.** This recipe was chosen from several attempts on the 10 Mendeley people, and so was the head crop.
- **Two cameras.** Other thermal cameras were not tested. The Tufts heads were cropped by hand, and on the page the visitor draws the box.
- **112 of the people have only about 3 pictures each,** so the score of one person says little.
- All emotions were acted. It always gives three scores, also for a picture without a face.

### Licence

The code of EmotiEffLib is Apache 2.0, but its page names no licence for the trained files. AffectNet and Tufts allow only non-commercial research and education, and neither says anything about models trained on their pictures. So the terms are **not clear**, and we take the careful side: **this model file is for non-commercial research only.** Keep the credit for both datasets and for EmotiEffLib. Details are in [DATA.md](DATA.md#models).

## Model card: looking down

**This model did not pass its test, so it is not used on the site.** It finds only 57% of the lowered heads in new classrooms. The rule, set before the test, asked for 65%.

A small model that sees one head from a class picture and says how likely it is that the head is tilted down, to a desk, a book, a phone or a lap.

| | |
| --- | --- |
| File | [`looking-down-d65dd00b.onnx`](../training/looking-down/model/looking-down-d65dd00b.onnx), 3,372,974 bytes, ONNX |
| Network | MobileNetV3-small, about 1.5 million weights |
| Input | A square of 128 by 128 pixels: the head, the shoulders and a bit of the desk |
| Output | One number from 0 to 1. From 0.5589 on, the head counts as looking down |
| Made by | Anshuman Anand Nayak, with Claude (an AI), 30 December 2026 |
| Licence | **Non-commercial research only.** See below |

### What it is for

Research and learning. It was made to add a "looking down" group to the class totals of the [class view](https://thermal-facial-emotion-detection.vercel.app/class-view). The file is in this repo so that anyone can repeat the test.

### What it must not be used for

- **Judging or grading a student.** Looking down can mean writing or reading. It does not mean that a student isn't paying attention.
- Following one student.
- Any decision about a person, such as marks, discipline, exams or work.
- Anything commercial.

### The data

All pictures are from the BowTurnHead part of SCB-Dataset: still pictures from real school classrooms in China. They show real children, so they are not in this repo or on the site. See [DATA.md](DATA.md).

Whole videos are on one side only, so the model never saw a test room.

| Part | Videos | Heads used | Who made the marks |
| --- | --- | --- | --- |
| Training | 25, and pictures without a video number | 11,021 | Claude (894), the dataset (6,382), and heads without a mark that were checked by a model (3,745) |
| Validation, to choose the model and its threshold | 6 | 344 | Claude |
| Test | 12 | 423 | Anshuman |

- **Claude, an AI, made the marks for training and validation** by looking at numbered sheets of heads. It marked 1,200 training heads and 402 validation heads, and left out the ones that it could not tell: 306 and 58.
- **Anshuman made the test marks by hand,** before he saw any answer of the model.
- The training also uses the dataset's own marks. Most lowered heads have no mark in the dataset, so a head without one is used as "not down" only if a model trained on other videos is sure about it. The dataset's "turned" marks needed the same check, because some of those heads are turned and down.

### Results

Measured once on the test videos, on 30 December 2026. All tables and the code are in [RESULTS.md](RESULTS.md).

| | Result | 95% range | Rule |
| --- | --- | --- | --- |
| Heads answered right | 78% (always answering "not down": 70%) | 72 to 84% | Better than always guessing: passed |
| Its "down" answers that are right | 66% | 47 to 80% | At least 65%: passed |
| Lowered heads that it finds | **57%** | 40 to 70% | At least 65%: **not passed** |

On the validation videos, three training runs with different seeds were right for 87.2%, 87.8% and 89.0% of the heads (average 88.0%), with an average AUC of 0.927. We kept the middle one by AUC. The test is the honest number, because those videos helped to choose the model.

### Weak points

- **Heads seen from behind.** About 4 in 10 of the lowered heads that it missed. It has no face to go by, and long hair hides the neck.
- **Heads that are only a little lowered,** with the whole face in view.
- **Heads that lean or look to one side.** 28 of its 37 false answers are heads that were marked as turned away.
- **Close heads.** Of the lowered heads that are 60 pixels wide or more, it finds only 35%.
- **It changes a lot from room to room:** from 95% right in the best test video to 51% in the worst.
- All pictures come from one set of school classrooms in China. Adults, lecture halls and other cameras were not tested.
- The marks for training and for the test come from two different markers, who may draw the line between "a little lowered" and "down" in different places.

### Licence

The network and its first weights are Apache 2.0 ([timm](https://huggingface.co/timm/mobilenetv3_small_100.lamb_in1k), trained on ImageNet). The dataset is for "academic research, personal learning, and non-commercial use only". So **this model file is for non-commercial research only, and the MIT License of the code does not cover it.**
