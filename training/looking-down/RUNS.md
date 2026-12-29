# Runs on the validation videos

Written by `7_compare.py table` from MLflow. The marks were made by Claude, an AI. These scores were used to choose the model, so they are not the test. The test is in [docs/RESULTS.md](../../docs/RESULTS.md).

| Date | Model | Seed | Hand marks | Rounds | AUC | Right | 95% range | Found | Correct | Seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 29 Dec 2026 23:40 | Always the most common answer | 0 | x1 | - | 0.500 | 69.2% | 50 to 85% | 0% | - | 0 |
| 29 Dec 2026 23:41 | Simple classifier on frozen MobileNetV3-small features | 0 | x1 | - | 0.763 | 74.4% | 68 to 81% | 58% | 58% | 77 |
| 29 Dec 2026 23:53 | Fine-tuned MobileNetV3-small | 0 | x1 | 10 | 0.896 | 84.3% | 81 to 88% | 75% | 75% | 646 |
| 29 Dec 2026 23:55 | Fine-tuned MobileNetV4-conv-small | 0 | x1 | 10 | 0.847 | 78.5% | 68 to 86% | 65% | 65% | 750 |
