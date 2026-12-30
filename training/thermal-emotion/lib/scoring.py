"""Scores from answers on people that the model did not see in training. Uses NumPy only."""

from typing import Any

import numpy as np

from lib.dataset import EMOTIONS

PEOPLE_NEEDED = 8
BETTER_PEOPLE_NEEDED = 7


def confusion(truth: np.ndarray, answers: np.ndarray) -> np.ndarray:
    """Rows are the real emotions, columns are the answers."""
    table = np.zeros((len(EMOTIONS), len(EMOTIONS)), int)
    np.add.at(table, (truth, answers), 1)
    return table


def macro_f1(table: np.ndarray) -> float:
    right = np.diag(table)
    total = table.sum(0) + table.sum(1)
    return float(np.mean(np.where(total > 0, 2 * right / np.maximum(total, 1), 0)))


def most_common_share(truth: np.ndarray) -> float:
    """The accuracy of always giving the most common emotion."""
    return float(np.bincount(truth).max() / len(truth))


def range_over_people(
    truth: np.ndarray, answers: np.ndarray, person: np.ndarray, times: int = 10_000
) -> tuple[float, float]:
    """95% range of the accuracy, made by drawing 10 people again and again."""
    people = np.unique(person)
    right = np.array([(truth == answers)[person == p].sum() for p in people])
    count = np.array([(person == p).sum() for p in people])
    drawn = np.random.default_rng(0).integers(0, len(people), (times, len(people)))
    scores = right[drawn].sum(1) / count[drawn].sum(1)
    low, high = np.percentile(scores, [2.5, 97.5])
    return float(low), float(high)


def score(truth: np.ndarray, answers: np.ndarray, person: np.ndarray) -> dict[str, Any]:
    table = confusion(truth, answers)
    low, high = range_over_people(truth, answers, person)
    people = []
    for p in np.unique(person):
        mine = person == p
        accuracy = float((truth == answers)[mine].mean())
        # Stricter than the guess for everybody: the best single guess for this person.
        guess = most_common_share(truth[mine])
        people.append(
            {
                "person": int(p),
                "pictures": int(mine.sum()),
                "accuracy": round(accuracy, 4),
                "guess": round(guess, 4),
                "beats_guess": accuracy > guess,
            }
        )
    return {
        "pictures": len(truth),
        "accuracy": round(float((truth == answers).mean()), 4),
        "range": [round(low, 4), round(high, 4)],
        "macro_f1": round(macro_f1(table), 4),
        "guess": round(most_common_share(truth), 4),
        "people": people,
        "confusion": table.tolist(),
    }


def rule(result: dict[str, Any]) -> dict[str, Any]:
    """May the page name an emotion? The rule was written before the first full run."""
    better = sum(p["beats_guess"] for p in result["people"])
    above = result["range"][0] > result["guess"]
    return {
        "people_needed": PEOPLE_NEEDED,
        "people_better_than_guess": better,
        "range_above_guess": above,
        "passed": better >= PEOPLE_NEEDED and above,
    }


def not_sure_limit(top: np.ndarray, right: np.ndarray) -> dict[str, float]:
    """The lowest top score from which at least 60% of the answers are right.

    At least a tenth of the pictures must be above it. If no limit does that, the page answers
    only for the tenth with the highest scores.
    """
    limits = np.arange(20, 100) / 100
    enough = [x for x in limits if (top >= x).mean() >= 0.1]
    good = [x for x in enough if right[top >= x].mean() >= 0.6]
    limit = float(good[0] if good else enough[-1])
    sure = top >= limit
    return {
        "limit": round(limit, 2),
        "share_answered": round(float(sure.mean()), 4),
        "accuracy_when_sure": round(float(right[sure].mean()), 4),
    }


def compare(
    truth: np.ndarray, first: np.ndarray, new: np.ndarray, person: np.ndarray, times: int = 10_000
) -> dict[str, Any]:
    """The new model against the first one, on the same pictures.

    The 95% range of the difference is made by drawing 10 people again and again.
    """
    people = np.unique(person)
    more = np.array(
        [((new == truth).astype(int) - (first == truth))[person == p].sum() for p in people]
    )
    count = np.array([(person == p).sum() for p in people])
    drawn = np.random.default_rng(0).integers(0, len(people), (times, len(people)))
    low, high = np.percentile(more[drawn].sum(1) / count[drawn].sum(1), [2.5, 97.5])
    return {
        "difference": round(float(more.sum() / count.sum()), 4),
        "range": [round(float(low), 4), round(float(high), 4)],
        "people": [round(float(m / c), 4) for m, c in zip(more, count, strict=True)],
        "people_better": int((more > 0).sum()),
    }


def replace_rule(new: dict[str, Any], step: dict[str, Any]) -> dict[str, Any]:
    """May the new model take the place of the first one? Written before the full run."""
    page = rule(new)["passed"]
    return {
        "passes_page_rule": page,
        "better_on_average": step["difference"] > 0,
        "people_needed": BETTER_PEOPLE_NEEDED,
        "people_better": step["people_better"],
        "passed": page and step["difference"] > 0 and step["people_better"] >= BETTER_PEOPLE_NEEDED,
    }
