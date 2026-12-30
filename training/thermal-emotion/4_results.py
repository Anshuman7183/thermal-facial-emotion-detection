"""Counts the scores from the saved answers and writes model/results.json. The site reads it."""

import json
import sys
from pathlib import Path

import numpy as np

from lib.dataset import DATA, EMOTIONS
from lib.scoring import not_sure_limit, rule, score

FILE = Path(__file__).parent / "model" / "results.json"

data = np.load(DATA / "prepared.npz")
truth, person = data["emotion"], data["person"]


def answers(name: str) -> np.ndarray:
    return np.load(DATA / "answers" / f"{name}.npy")


main = answers("main")
result = score(truth, main.argmax(1), person)
maps = np.load(DATA / "answers" / "maps.npy")
summary = {
    "about": "Scores on people that the model did not see in training. See README.md.",
    "emotions": EMOTIONS,
    "data": json.loads((DATA / "summary.json").read_text()),
    "main": result,
    "rule": rule(result),
    "not_sure": not_sure_limit(main.max(1), main.argmax(1) == truth),
    "checks": {n: score(truth, answers(n).argmax(1), person) for n in ("strip", "outside")},
    "comparison": {"zero": score(truth, answers("zero").argmax(1), person)},
    # Where Grad-CAM finds the reasons, on unseen people. Each map adds up to about 1.
    "heat_maps": {
        name: maps[truth == i].mean(0).round(4).tolist() for i, name in enumerate(EMOTIONS)
    },
}
# With a random split everybody is on both sides, so people are only a way to group here.
summary["checks"]["random"] = score(truth, answers("random").argmax(1), person)
FILE.write_text(json.dumps(summary, indent=1) + "\n", newline="\n")

if "--show" in sys.argv:
    for name in ("main", "strip", "outside", "random", "zero"):
        s = (
            summary["main"]
            if name == "main"
            else {**summary["checks"], **summary["comparison"]}[name]
        )
        people = " ".join(
            f"{p['accuracy']:.2f}{'' if p['beats_guess'] else '-'}" for p in s["people"]
        )
        print(
            name, s["accuracy"], s["range"], "f1", s["macro_f1"], "guess", s["guess"], "|", people
        )
    print(summary["rule"], summary["not_sure"])
    print(np.array(result["confusion"]))
