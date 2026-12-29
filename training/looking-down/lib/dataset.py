"""Puts the marks together: which heads are down, which are not, and how often to show each."""

import json

import numpy as np

from .marks import DOWN, NO_MARK, NOT_DOWN
from .settings import CUTS, MARKS

LETTERS = {"d": DOWN, "n": NOT_DOWN, "x": NO_MARK}
CLEARLY_NOT_DOWN = 0.15  # An unmarked head counts as "not down" only below this score.
MAYBE_DOWN = (
    0.5  # A head that the dataset calls "turned" can be down too. Above this score it is left out.
)

# How much of the training each group gets. A group's heads share it equally.
SHARES = {"by hand": 0.4, "bow": 0.25, "turned": 0.15, "unmarked": 0.2}


def hand_marks(name: str, size: int) -> tuple[np.ndarray, np.ndarray]:
    """The marks of one set of sheets, for all heads of its part, and which heads were seen."""
    answer, seen = np.full(size, NO_MARK), np.zeros(size, bool)
    file = MARKS / f"{name}.txt"
    if file.exists():
        rows = json.loads((MARKS / f"{name}.json").read_text())["rows"]
        letters = "".join(file.read_text().split())
        if len(letters) != len(rows):
            raise ValueError(f"{name}: {len(letters)} marks for {len(rows)} heads")
        answer[rows] = [LETTERS[letter] for letter in letters]
        seen[rows] = True
    return answer, seen


def put_together(dataset, by_hand, seen, score=None):
    """The answer for each head, and how often to draw it in training.

    A mark by hand always wins, and a head that could not be told is not used. `score` comes from
    a model that was trained on other videos. Without it, no unmarked head is used.
    """
    group = np.full(len(dataset), "not used", dtype="U8")
    group[dataset == DOWN] = "bow"
    group[dataset == NOT_DOWN] = "turned"
    if score is not None:
        group[(dataset == NO_MARK) & (score < CLEARLY_NOT_DOWN)] = "unmarked"
        group[(dataset == NOT_DOWN) & (score > MAYBE_DOWN)] = "not used"
    group[seen] = np.where(by_hand[seen] == NO_MARK, "not used", "by hand")

    is_down = np.where(seen, by_hand, dataset) == DOWN
    weight = np.zeros(len(dataset))
    for name, share in SHARES.items():
        here = group == name
        if here.any():
            weight[here] = share / here.sum()
    return is_down, weight, group


def training(score_file: str | None = None):
    """Squares, answers, weights, groups and the table of all training heads."""
    table = np.load(CUTS / "training-table.npy")
    by_hand, seen = hand_marks("chance", len(table))
    more, also = hand_marks("unsure", len(table))
    by_hand[also], seen[also] = more[also], True
    score = np.load(CUTS / score_file) if score_file else None
    is_down, weight, group = put_together(table["mark"], by_hand, seen, score)
    squares = np.load(CUTS / "training.npy", mmap_mode="r")
    return squares, is_down, weight, group, table


def validation():
    """Squares, answers and videos of the validation heads that could be told."""
    table = np.load(CUTS / "validation-table.npy")
    by_hand, _ = hand_marks("validation", len(table))
    use = by_hand != NO_MARK
    squares = np.load(CUTS / "validation.npy", mmap_mode="r")
    return squares[use], by_hand[use] == DOWN, table["video"][use]
