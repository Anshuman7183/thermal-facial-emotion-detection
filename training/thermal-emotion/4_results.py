"""Counts the scores from the saved answers and writes model/results.json. The site reads it."""

import json
import sys
from pathlib import Path
from typing import Any

import numpy as np

from lib.dataset import DATA, EMOTIONS
from lib.scoring import compare, not_sure_limit, replace_rule, rule, score

FILE = Path(__file__).parent / "model" / "results.json"
# Tried outside this repo before the second recipe was chosen, each time leaving one person out.
ROUGH_TESTS = {
    "Train only the last layers of the first network": 0.45,
    "Teach the network to ignore who the person is": 0.48,
    "Stronger random changes and erased blocks": 0.48,
    "A network that knows emotions from normal photos, not retrained": 0.47,
    "The same network, with its last blocks retrained": 0.56,
}

data = np.load(DATA / "prepared.npz")
truth, person = data["emotion"], data["person"]


def answers(name: str) -> np.ndarray:
    return np.load(DATA / "answers" / f"{name}.npy")


def results_of(main: str, outside: str, random: str, maps: str) -> dict[str, Any]:
    """Everything about one of our two models."""
    scores = answers(main)
    result = score(truth, scores.argmax(1), person)
    heat = answers(maps)
    return {
        "main": result,
        "rule": rule(result),
        "not_sure": not_sure_limit(scores.max(1), scores.argmax(1) == truth),
        "checks": {
            "strip": score(truth, answers("strip").argmax(1), person),
            "outside": score(truth, answers(outside).argmax(1), person),
            # Here everybody is on both sides, so people are only a way to group the pictures.
            "random": score(truth, answers(random).argmax(1), person),
        },
        # Where Grad-CAM finds the reasons, on unseen people. Each map adds up to about 1.
        "heat_maps": {
            name: heat[truth == i].mean(0).round(4).tolist() for i, name in enumerate(EMOTIONS)
        },
    }


first = results_of("main", "outside", "random", "maps")
photos = results_of("photos-main", "photos-outside", "photos-random", "photos-maps")
step = compare(truth, answers("main").argmax(1), answers("photos-main").argmax(1), person)
replace = replace_rule(photos["main"], step)
on_page, other = (photos, first) if replace["passed"] else (first, photos)
summary = {
    "about": "Scores on people that the model did not see in training. See README.md.",
    "emotions": EMOTIONS,
    "data": json.loads((DATA / "summary.json").read_text()),
    # The model on the page, and then the other one.
    "recipe": "photos" if replace["passed"] else "first",
    **on_page,
    "comparison": {"zero": score(truth, answers("zero").argmax(1), person)},
    "other": {key: value for key, value in other.items() if key != "heat_maps"},
    "step": step,
    "replace": replace,
    # Not made by code in this repo. See "The second recipe" in README.md.
    "rough_tests": [
        {"change": change, "accuracy": accuracy} for change, accuracy in ROUGH_TESTS.items()
    ],
}
FILE.write_text(json.dumps(summary, indent=1) + "\n", newline="\n")

if "--show" in sys.argv:
    for name, model in (("first", first), ("photos", photos)):
        for part, s in (("main", model["main"]), *model["checks"].items()):
            people = " ".join(
                f"{p['accuracy']:.2f}{'' if p['beats_guess'] else '-'}" for p in s["people"]
            )
            print(name, part, s["accuracy"], s["range"], "f1", s["macro_f1"], "|", people)
        print(model["rule"], model["not_sure"])
        print(np.array(model["main"]["confusion"]))
    print("guess", photos["main"]["guess"], step, replace)
