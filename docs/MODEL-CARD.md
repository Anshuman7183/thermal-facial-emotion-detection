# Model cards

We trained two models. The site uses the first one. The second did not pass its test.

1. [Thermal emotion](#model-card-thermal-emotion)
2. [Looking down](#model-card-looking-down)

## Model card: thermal emotion

A small model that sees one head from a thermal picture and gives a score to five **acted** emotions: natural, happy, sad, angry and surprise. **On people it had never seen, it was right for 49% of the pictures. Always guessing the most common emotion gets 21%.**

| | |
| --- | --- |
| File | [`thermal-emotion-6b035fc9.onnx`](../training/thermal-emotion/model/thermal-emotion-6b035fc9.onnx), 3,410,077 bytes, ONNX, FP16 |
| Network | MobileNetV3-small, about 1.5 million weights |
| Input | A grey square of 160 by 160 pixels with one head, where brighter is warmer |
| Output | Five scores that add up to 1. Under 0.59, the page says "Not sure" |
| Made by | Anshuman Anand Nayak, with Claude (an AI), 30 December 2026 |
| Licence | MIT, like the code. Keep the credit for the dataset (CC BY 4.0) and for the first weights (timm, Apache 2.0) |

### What it is for

Research and learning: to show what a model can and can't read from a thermal picture of a face. It is on the [Thermal close-up page](https://thermal-facial-emotion-detection.vercel.app/thermal-close-up).

### What it must not be used for

- Judging students, patients, workers or anyone else. A face doesn't prove a feeling.
- Emotion recognition at school or at work. The [EU AI Act, Article 5](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-5) bans it, except for medical or safety reasons.
- Any decision about a person.

### The data

2,274 of the 2,485 emotion pictures in the [Comprehensive Facial Thermal Dataset](DATA.md#datasets), of 10 people. The other 211 were left out, because we could not tell for certain who is in them.

### Results

Tested by leaving one person out, 10 times. The [plan](../training/thermal-emotion/README.md#the-plan) was pushed before the first full run. All tables are in [RESULTS.md](RESULTS.md#thermal-emotion-is-it-right).

| | Result |
| --- | --- |
| Right on unseen people | **49%**, 95% range 42 to 56% |
| Macro F1 | 0.48 |
| Always guessing | 21% |
| Worst and best person | 33% and 66% |

**This exact file has no score of its own.** It was trained on all 10 people, so nobody is left to test it on. The score belongs to the recipe.

### Weak points

- **Only 10 people, one camera (UNI-T UTi165A).** All seem to be men, and most heads are seen from the side. Women, children and other cameras were not tested.
- **The score may be slightly too kind,** because the head crop was chosen after a rough test on the same 10 people.
- **A natural face is called angry more often than natural.**
- A model that sees only the area outside the head gets 26%, a little more than guessing. So the room or the clothes may help slightly.
- For surprise, the model also looks at the two top corners, which are not the face.
- It always gives five scores, also for a picture without a face.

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
