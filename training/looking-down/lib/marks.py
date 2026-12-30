"""Reads the dataset's own marks, and finds the head that each mark belongs to."""

import numpy as np

from .heads import BOTTOM, LEFT, RIGHT, TOP

DOWN, NOT_DOWN, NO_MARK = 1, 0, -1


def read_marks(text: str) -> np.ndarray:
    """Rows of kind (0 bow, 1 turn), left, top, right, bottom. Positions go from 0 to 1."""
    rows = [[float(v) for v in line.split()] for line in text.splitlines() if line.strip()]
    table = np.array(rows).reshape(-1, 5)
    kind, x, y, width, height = table.T
    return np.column_stack([kind, x - width / 2, y - height / 2, x + width / 2, y + height / 2])


def marks_for_heads(heads: np.ndarray, marks: np.ndarray) -> np.ndarray:
    """DOWN, NOT_DOWN or NO_MARK for each head.

    A box in the dataset goes around the upper body, and the head is at the top of it. When two
    heads fit almost as well, nobody gets the mark. A head that is marked twice is down.
    """
    answer = np.full(len(heads), NO_MARK)
    if not len(heads):
        return answer
    x = (heads[:, LEFT] + heads[:, RIGHT]) / 2
    y = (heads[:, TOP] + heads[:, BOTTOM]) / 2
    tall = heads[:, BOTTOM] - heads[:, TOP]
    for kind, left, top, right, bottom in marks:
        inside = (x > left) & (x < right) & (y > top) & (y < bottom)
        too_low = np.abs(heads[:, TOP] - top) / tall
        off_centre = np.abs(x - (left + right) / 2) / (right - left)
        misfit = np.where(inside, too_low + off_centre, np.inf)
        order = np.argsort(misfit)
        best = order[0]
        if misfit[best] > 0.6:
            continue
        if len(order) > 1 and misfit[order[1]] - misfit[best] < 0.25:
            continue
        answer[best] = max(answer[best], DOWN if kind == 0 else NOT_DOWN)
    return answer
