"""Three emotions and two datasets: who is in which part, how batches are drawn, and the scores.

Uses NumPy only.
"""

from collections.abc import Callable, Iterator
from typing import Any

import numpy as np

from lib.scoring import most_common_share

EMOTIONS = ("neutral", "happy", "surprised")
PARTS = 10
MENDELEY, TUFTS = 0, 1
PEOPLE_NEEDED = 8


def parts_of(person: np.ndarray, dataset: np.ndarray) -> np.ndarray:
    """Puts each person in one of 10 parts: 1 Mendeley person and about 11 Tufts people in each."""
    part = np.zeros(len(person), int)
    chance = np.random.default_rng(0)
    for source in (MENDELEY, TUFTS):
        people = chance.permutation(np.unique(person[dataset == source]))
        for place, p in enumerate(people):
            part[person == p] = place % PARTS + 1
    return part


def endless(use: np.ndarray, person: np.ndarray, chance: np.random.Generator) -> Iterator[int]:
    """Every person once in each round, and every picture of a person before one comes again."""
    pictures = {p: use[person[use] == p] for p in np.unique(person[use])}
    waiting: dict[Any, list[int]] = {p: [] for p in pictures}
    while True:
        for p in chance.permutation(list(pictures)):
            if not waiting[p]:
                waiting[p] = chance.permutation(pictures[p]).tolist()
            yield waiting[p].pop()


def fair_draw(
    use: np.ndarray, person: np.ndarray, dataset: np.ndarray, batch: int, seed: int = 0
) -> Callable[[int], np.ndarray]:
    """Half of each batch comes from each dataset, and in it each person is drawn equally often."""
    chance = np.random.default_rng(seed)
    sources = [endless(use[dataset[use] == d], person, chance) for d in (MENDELEY, TUFTS)]

    def draw(count: int) -> np.ndarray:
        return np.array([next(sources[i % batch >= batch // 2]) for i in range(count)])

    return draw


def per_person(right: np.ndarray, person: np.ndarray) -> np.ndarray:
    return np.array([right[person == p].mean() for p in np.unique(person)])


def score_people(truth: np.ndarray, answers: np.ndarray, person: np.ndarray) -> dict[str, Any]:
    """Each person counts the same, however many pictures they have."""
    each = per_person(truth == answers, person)
    drawn = np.random.default_rng(0).integers(0, len(each), (10_000, len(each)))
    low, high = np.percentile(each[drawn].mean(1), [2.5, 97.5])
    size = len(EMOTIONS)
    table = np.zeros((size, size), int)
    np.add.at(table, (truth, answers), 1)
    total = table.sum(0) + table.sum(1)
    return {
        "people": len(each),
        "pictures": len(truth),
        "accuracy": round(float(each.mean()), 4),
        "range": [round(float(low), 4), round(float(high), 4)],
        # Always the same answer, scored in the same way. The best of the three.
        "guess": round(max(float(per_person(truth == e, person).mean()) for e in range(size)), 4),
        "macro_f1": round(float(np.mean(2 * np.diag(table) / np.maximum(total, 1))), 4),
        "confusion": table.tolist(),
    }


def score_all(
    truth: np.ndarray, answers: np.ndarray, person: np.ndarray, dataset: np.ndarray
) -> dict[str, Any]:
    """Everybody together, each dataset alone, and each Mendeley person."""
    result = score_people(truth, answers, person)
    for name, source in (("mendeley", MENDELEY), ("tufts", TUFTS)):
        at = dataset == source
        result[name] = score_people(truth[at], answers[at], person[at])
    result["mendeley"]["each"] = []
    for p in np.unique(person[dataset == MENDELEY]):
        mine = person == p
        accuracy = float((truth == answers)[mine].mean())
        guess = most_common_share(truth[mine])
        result["mendeley"]["each"].append(
            {
                "person": int(p),
                "accuracy": round(accuracy, 4),
                "guess": round(guess, 4),
                "beats_guess": accuracy > guess,
            }
        )
    return result


def rule(result: dict[str, Any]) -> dict[str, Any]:
    """May this model go on the page? Written before the full run."""
    better = sum(p["beats_guess"] for p in result["mendeley"]["each"])
    above = result["range"][0] > result["guess"]
    tufts = result["tufts"]["accuracy"] > result["tufts"]["guess"]
    return {
        "range_above_guess": above,
        "mendeley_people_needed": PEOPLE_NEEDED,
        "mendeley_people_better_than_guess": better,
        "tufts_better_than_guess": tufts,
        "passed": above and better >= PEOPLE_NEEDED and tufts,
    }
