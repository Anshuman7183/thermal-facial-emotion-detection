# Datasets and models

Each dataset and model must be listed here, with its licence and link, before it is used. Dataset pictures never go in this repo or on the site, because they show real people.

## Models

| Name | Used for | Licence | Link |
| --- | --- | --- | --- |
| DEIMv2-Wholebody34, size N | Class view: finds heads, faces and the direction of each head | Apache 2.0 and Meta's DINOv3 License | [Made by PINTO0309](https://github.com/PINTO0309/PINTO_model_zoo/tree/main/472_DEIMv2-Wholebody34), [packaged by paulingalls](https://huggingface.co/paulingalls/deimv2-wholebody34-n-onnx) |
| MobileNetV3-small, `mobilenetv3_small_100.lamb_in1k` | Starting point for our "looking down" model and our first thermal model | Apache 2.0 | [timm on Hugging Face](https://huggingface.co/timm/mobilenetv3_small_100.lamb_in1k) |
| EfficientNet-B0 for emotions, `enet_b0_8_best_afew`, by Andrey Savchenko | Starting point for our thermal emotion models with five and with three emotions. The file itself is not in this repo | Apache 2.0 for the code. Learned from AffectNet, which is for non-commercial research. See below | [EmotiEffLib](https://github.com/HSE-asavchenko/face-emotion-recognition) |
| MobileNetV4-conv-small, `mobilenetv4_conv_small.e2400_r224_in1k` | A second small network, only to compare with. Not kept | Apache 2.0 | [timm on Hugging Face](https://huggingface.co/timm/mobilenetv4_conv_small.e2400_r224_in1k) |
| **Our own thermal emotion model** (three emotions) | Thermal close-up page | **Non-commercial research only**, because its starting network learned from AffectNet, and it learned from the Tufts Face Database. Their terms do not mention trained models, so this is unclear. The MIT License of the code does not cover it | [Model card](MODEL-CARD.md#model-card-thermal-emotion), [file](../training/thermal-emotion/model) |
| **Our own "looking down" model** | Research only. It did not pass its test, so the site does not use it | **Non-commercial research only**, because it was trained on SCB-Dataset. The MIT License of the code does not cover it | [Model card](MODEL-CARD.md#model-card-looking-down), [file and licence note](../training/looking-down/model) |

About the head model, DEIMv2-Wholebody34:

**Made with DINOv3.** Both licences are next to the model file, in `apps/web/public/models`. Meta's licence forbids some uses, such as military, weapons and spying. Neither the makers nor Meta endorse this project.

- The file is 15,378,138 bytes. Its SHA-256 is `901f2b0091e8169632ceb7b7e8781e8ad5681c1adbf649fa278784da410ca0b2`. The start of it is in the file name, so a changed model gets a new address.
- The model can also guess if a person is an adult, a child, male or female. **This project never uses those answers.** The first line after each run throws them away, and a test checks that.
- We did not train this model. How often the page is right with it is in [RESULTS.md](RESULTS.md).

About the emotion network, `enet_b0_8_best_afew`:

- The file is `models/affectnet_emotions/enet_b0_8_best_afew.pt`, 16,419,305 bytes. Its SHA-256 is `47c1423f3e6f50e3750bf7b0eda7db947c9ce0c2637e1766bf2187eddc652b17`.
- **The licence of its numbers is not clear.** The README says: "The code of EmotiEffLib is released under the Apache-2.0 License". It does not name a licence for the trained files.
- It learned from AffectNet. We never had that dataset. Its [official page](http://mohammadmahoor.com/pages/databases/affectnet/) says "for research purposes only". The [licence agreement on the AffectNet+ page](http://mohammadmahoor.com/pages/databases/affectnetplus/), read on 30 December 2026, allows "non-commercial, research and educational purposes" and forbids giving the dataset to others. **It says nothing about models trained on it.** We could not read the older agreement for AffectNet alone.
- Before that, it learned from [VGGFace2](https://github.com/ox-vgg/vgg_face2), photos of the faces of known people. Its [official page](https://www.robots.ox.ac.uk/~vgg/data/vgg_face2/) says that it is no longer available there. We found no terms for it on either page.
- So any model that we make from it is **for non-commercial research only, and the MIT License of the code does not cover it.** This is our careful reading, not legal advice.
- Paper about AffectNet: A. Mollahosseini, B. Hasani and M. H. Mahoor, [AffectNet: A Database for Facial Expression, Valence, and Arousal Computing in the Wild](https://doi.org/10.1109/TAFFC.2017.2740923), 2017. The makers do not endorse this project.

## Datasets

| Name | Used for | Terms, read on 30 December 2026 | Link |
| --- | --- | --- | --- |
| SCB-Dataset, BowTurnHead part (`SCB_BowTurnHead_20250509.zip`), by Fan Yang | Training and testing our own "looking down" model | [Its README](https://github.com/Whiffe/SCB-dataset): "intended for academic research, personal learning, and non-commercial use only" | [Hugging Face, commit `0fdc46f`](https://huggingface.co/datasets/wintonYF/SCB-Dataset/tree/0fdc46fe393d251320def8c6d10cbc95d89f7da6/SCB_BowTurnHead_20250509) |
| Comprehensive Facial Thermal Dataset, version 1, by Mohamed Fawzi Abdelshafie Abuhussein, Ashraf Darwish and Aboul Ella Hassanien | Training and testing our own thermal emotion model | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | [Mendeley Data, 10.17632/8885sc9p4z.1](https://data.mendeley.com/datasets/8885sc9p4z/1) |
| Tufts Face Database, folder `TD_IR_EMOTIONS_CROPPED`, by the Panetta Vision and Sensing Lab, Tufts University | Training and testing our own thermal model with 3 emotions | [Its README](https://github.com/kpvisionlab/Tufts-Face-Database), read on 31 December 2026: "only for non-commercial research and educational purposes", and "No permission is granted to reproduce the database or post into any webpage or any other storage means." The terms do not mention trained models, so it is **unclear** if one may be published. No picture is in this repo or on the site | http://tdface.ece.tufts.edu/ |

About SCB-Dataset:

- The file is 315,224,668 bytes. Its SHA-256 is `a0fdd6637fb286cbc5d3de83c09f4143686eab0da4d92e4d8007b6b14b3ca828`.
- **The pictures show real school children.** They stay in one folder on Anshuman's computer, outside this repo. No picture, cut-out head or marking sheet goes into Git, a pull request, the site, a report or an online service.
- The same README also says that all rights are reserved, and that copying or passing on the dataset needs permission. So we never pass on any part of it. The page on Hugging Face names no licence.
- Paper: Fan Yang, [SCB-dataset: A dataset for detecting student classroom behavior](https://arxiv.org/abs/2304.02488), 2023.

About the Comprehensive Facial Thermal Dataset:

- Paper by the same authors: [Exploring Thermography Technology: A Comprehensive Facial Dataset for Face Detection, Recognition, and Emotion](https://arxiv.org/abs/2407.09494), 2024. It gives 2,485 emotion pictures, made with a UNI-T UTi165A camera. The dataset's own page gives other totals. We counted 2,485.
- What we changed: cut off the printed parts, turned the colours into grey, and cropped to the head. Only for training, on Anshuman's computer.
- **The pictures show real people.** The licence would allow showing them, but this project never does. Neither page says how the people gave their consent.
- The makers do not endorse this project.

Tufts asks for this reference: Panetta, Karen, Qianwen Wan, Sos Agaian, Srijith Rajeev, Shreyas Kamath, Rahul Rajendran, Shishir Rao et al. "A comprehensive database for benchmarking imaging systems." IEEE Transactions on Pattern Analysis and Machine Intelligence (2018).

## Test picture

| Name | Used for | Terms | Link |
| --- | --- | --- | --- |
| STS125-S-002, the crew portrait of STS-125 (2007). Courtesy of NASA | Browser tests and speed measurements only | [NASA's media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/): NASA pictures are generally not under copyright in the United States | [NASA picture](https://images.nasa.gov/details/STS125-S-002) |

It is in `apps/web/e2e/pictures`, as a picture and as two short clips made from it. In one of them the crew is very small, to test the Large room setting. That folder is not part of the site. The seven astronauts are adults who posed for an official portrait. NASA does not endorse this project.

## Sample clips on the site

Both are stock clips, used under the [Pexels License](https://www.pexels.com/license/), read on 30 December 2026. It allows use on a website and changes, and it asks for no credit. We give credit anyway.

| Name on the site | Clip and maker | What we changed |
| --- | --- | --- |
| Full lecture hall | [Lecture Hall with Engaged University Students](https://www.pexels.com/video/lecture-hall-with-engaged-university-students-37451040/) by This And No Internet 25 | Only the first 1.5 seconds. Ceiling and nearest row cut off, the slow turn of the camera cancelled out, 1920 by 1080 pixels, half speed, forwards and backwards twice, 11.7 seconds. The clip is in HDR, and we show its values as normal colours |
| Small class | [Students Listening to the Professor](https://www.pexels.com/video/students-listening-to-the-professor-8198513/) by Yan Krukau | 1280 by 720 pixels and a smaller file, 16.4 seconds |

- **The MIT License of this repo does not cover them.** Pexels does not allow passing on its clips by themselves, so get them from Pexels, not from here.
- The people in them have nothing to do with this project and do not endorse it. The heads that the model finds are blurred on the page, unless a visitor turns that off. A head that it misses is not blurred.
- Pexels describes them as university and college students. Nobody in them looks like a child, but no page states anyone's age.
- They have no sound, and no information about the camera or the place is left in the files.

## Sample thermal pictures on the site

Both are self-portraits by adults, from Wikimedia Commons, read on 30 December 2026. The files are not changed.

| Name on the site | Picture and maker | Licence |
| --- | --- | --- |
| Face with glasses | [Thermal image - face - 3](https://commons.wikimedia.org/wiki/File:Thermal_image_-_face_-_3.jpg), by Alex and Jarek Tuszyński. Asked credit: "Jarek Tuszyński / CC-BY-SA-3.0" | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| Face with sunglasses | [Self portrait with thermal imager](https://commons.wikimedia.org/wiki/File:Self_portrait_with_thermal_imager.jpg), by Nadya Peek | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |

- **The MIT License of this repo does not cover them.** Their own licences do.
- They come from other cameras than the training pictures, and nobody knows which emotion is right. So they show how the page works, and not how good it is.
- The makers have nothing to do with this project and do not endorse it.

## Software on the site

| Name | Used for | Licence | Link |
| --- | --- | --- | --- |
| ONNX Runtime Web 1.31.1 | Runs the model in the browser | MIT | https://github.com/microsoft/onnxruntime |

The face in the home page demo and in the preview picture for shared links is drawn from simple maths shapes. It is not a person, a photo or an AI-made portrait.

## Fonts

| Font | Used for | Licence | Link |
| --- | --- | --- | --- |
| Big Shoulders | Headings and large numbers | OFL-1.1 | https://fontsource.org/fonts/big-shoulders |
| Atkinson Hyperlegible Next | All other text | OFL-1.1 | https://fontsource.org/fonts/atkinson-hyperlegible-next |
