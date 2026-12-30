# Runs on the validation videos

Written by `7_compare.py table` from MLflow. The marks were made by Claude, an AI. These scores were used to choose the model, so they are not the test. The test is in [docs/RESULTS.md](../../docs/RESULTS.md).

| Date | Model | Seed | Hand marks | Rounds | AUC | Right | 95% range | Found | Correct | Seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 30 Dec 2026 05:10 | Always the most common answer | 0 | xnan | - | 0.500 | 69.2% | 50 to 85% | 0% | - | 0 |
| 30 Dec 2026 05:11 | Simple classifier on frozen MobileNetV3-small features | 0 | xnan | - | 0.763 | 74.4% | 68 to 81% | 58% | 58% | 77 |
| 30 Dec 2026 05:23 | Fine-tuned MobileNetV3-small | 0 | xnan | 10 | 0.896 | 84.3% | 81 to 88% | 75% | 75% | 646 |
| 30 Dec 2026 05:25 | Fine-tuned MobileNetV4-conv-small | 0 | xnan | 10 | 0.847 | 78.5% | 68 to 86% | 65% | 65% | 750 |
| 30 Dec 2026 05:36 | Fine-tuned MobileNetV3-small | 0 | x2.5 | 10 | 0.927 | 87.2% | 85 to 89% | 79% | 79% | 630 |
| 30 Dec 2026 05:36 | Fine-tuned MobileNetV3-small | 1 | x1 | 10 | 0.917 | 87.8% | 87 to 88% | 80% | 80% | 630 |
