"""Counts the scores of the model with three emotions, when all parts of its test are done.

It adds them to model/results.json under `three`. The site then picks the model for its page.
"""

import json
from pathlib import Path

import numpy as np

from lib.dataset import DATA
from lib.scoring import not_sure_limit
from lib.three import EMOTIONS, rule, score_all

FILE = Path(__file__).parent / "model" / "results.json"
data = np.load(DATA / "three.npz")
truth, person, dataset = data["emotion"], data["person"], data["dataset"]


def answers(name: str) -> np.ndarray:
    return np.load(DATA / "answers" / f"{name}.npy")


scores, heat = answers("three-main"), answers("three-main-maps")
main = score_all(truth, scores.argmax(1), person, dataset)
three = {
    "emotions": EMOTIONS,
    "data": json.loads((DATA / "three-summary.json").read_text()),
    "main": main,
    "rule": rule(main),
    "not_sure": not_sure_limit(scores.max(1), scores.argmax(1) == truth),
    "check": score_all(truth, answers("three-check").argmax(1), person, dataset),
    "heat_maps": {
        name: heat[truth == i].mean(0).round(4).tolist() for i, name in enumerate(EMOTIONS)
    },
}
summary = json.loads(FILE.read_text())
summary["three"] = three
FILE.write_text(json.dumps(summary, indent=1) + "\n", newline="\n")
for name in ("main", "check"):
    print(name, json.dumps({k: v for k, v in three[name].items() if k != "heat_maps"}))
print(three["rule"], three["not_sure"])
