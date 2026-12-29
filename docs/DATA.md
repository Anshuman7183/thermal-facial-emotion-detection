# Datasets and models

Each dataset and model must be listed here, with its licence and link, before it is used. Dataset pictures never go in this repo or on the site, because they show real people.

## Models

| Name | Used for | Licence | Link |
| --- | --- | --- | --- |
| DEIMv2-Wholebody34, size N | Class view: finds heads, faces and the direction of each head | Apache 2.0 and Meta's DINOv3 License | [Made by PINTO0309](https://github.com/PINTO0309/PINTO_model_zoo/tree/main/472_DEIMv2-Wholebody34), [packaged by paulingalls](https://huggingface.co/paulingalls/deimv2-wholebody34-n-onnx) |

**Made with DINOv3.** Both licences are next to the model file, in `apps/web/public/models`. Meta's licence forbids some uses, such as military, weapons and spying. Neither the makers nor Meta endorse this project.

- The file is 15,378,138 bytes. Its SHA-256 is `901f2b0091e8169632ceb7b7e8781e8ad5681c1adbf649fa278784da410ca0b2`. The start of it is in the file name, so a changed model gets a new address.
- The model can also guess if a person is an adult, a child, male or female. **This project never uses those answers.** The first line after each run throws them away, and a test checks that.
- We did not train this model and have not measured how often it is right. No score is claimed.

## Datasets

None yet.

## Test picture

| Name | Used for | Terms | Link |
| --- | --- | --- | --- |
| STS125-S-002, the crew portrait of STS-125 (2007). Courtesy of NASA | Browser tests and speed measurements only | [NASA's media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/): NASA pictures are generally not under copyright in the United States | [NASA picture](https://images.nasa.gov/details/STS125-S-002) |

It is in `apps/web/e2e/pictures`, as a picture and as two short clips made from it. In one of them the crew is very small, to test the Large room setting. That folder is not part of the site. The seven astronauts are adults who posed for an official portrait. NASA does not endorse this project.

## Software on the site

| Name | Used for | Licence | Link |
| --- | --- | --- | --- |
| ONNX Runtime Web 1.31.1 | Runs the model in the browser | MIT | https://github.com/microsoft/onnxruntime |

The face in the home page demo is drawn from simple maths shapes. It is not a person, a photo or an AI-made portrait.

## Fonts

| Font | Used for | Licence | Link |
| --- | --- | --- | --- |
| Big Shoulders | Headings and large numbers | OFL-1.1 | https://fontsource.org/fonts/big-shoulders |
| Atkinson Hyperlegible Next | All other text | OFL-1.1 | https://fontsource.org/fonts/atkinson-hyperlegible-next |
