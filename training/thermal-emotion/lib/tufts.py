"""The first step for the Tufts pictures: who and what is in each file, and the grey square.

The dataset's own folder TD_IR_EMOTIONS_CROPPED holds heads that people cropped by hand, as
`<person>/TD_IR_E_<expression>.jpg`. They are not cropped again.
"""

import hashlib
import re
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from lib.prepare import SIZE, Box, to_square

FOLDER = "TD_IR_EMOTIONS_CROPPED"
# From the dataset's Class.txt. 3 (eyes closed) and 5 (sunglasses) are not used.
EXPRESSIONS = {1: 0, 2: 1, 4: 2}
WITHDRAWN = 47
PEOPLE = [n for n in range(1, 114) if n != WITHDRAWN]
FIRST_NUMBER = 1000  # Tufts person 1 is 1001, so nobody has the number of a Mendeley person.
_NAME = re.compile(r"TD_IR_E_([1-5])\.jpg", re.IGNORECASE)


@dataclass(frozen=True)
class TuftsPicture:
    path: Path
    person: int
    emotion: int


def load_tufts(folder: Path) -> tuple[list[TuftsPicture], list[str], int]:
    """The pictures to use, what is missing, and how many were left out as copies.

    The same picture under two people or two expressions is left out everywhere: nobody can say
    which label is right.
    """
    found: dict[str, list[TuftsPicture]] = {}
    for path in sorted((folder / FOLDER).glob("*/*")):
        name = _NAME.fullmatch(path.name)
        if not name or int(name[1]) not in EXPRESSIONS or int(path.parent.name) not in PEOPLE:
            continue
        picture = TuftsPicture(path, int(path.parent.name), EXPRESSIONS[int(name[1])])
        found.setdefault(hashlib.sha256(path.read_bytes()).hexdigest(), []).append(picture)
    have = {(p.person, p.emotion) for same in found.values() for p in same}
    missing = [f"{n}: {e}" for n in PEOPLE for e, i in EXPRESSIONS.items() if (n, i) not in have]
    used = sorted(
        (same[0] for same in found.values() if len(same) == 1), key=lambda p: (p.person, p.emotion)
    )
    return used, missing, len(have) - len(used)


def grey_of(rgb: np.ndarray) -> np.ndarray:
    """These pictures are already grey. A coloured one would need a table, so it is refused."""
    if int(np.ptp(rgb.astype(int), axis=2).max()) > 8:
        raise ValueError("This picture has colours")
    return rgb[:, :, 1]


def whole(grey: np.ndarray) -> np.ndarray:
    """No second crop: the whole picture as a square of 160 by 160."""
    return to_square(grey, Box(0, 0, grey.shape[1], grey.shape[0]))


def middle_minus_corners(grey: np.ndarray) -> float:
    """Above 0 when the face is brighter than the background, so when warmer is brighter."""
    h, w = grey.shape
    y, x = max(1, h // 10), max(1, w // 10)
    corners = [grey[:y, :x], grey[:y, -x:]]
    middle = grey[h // 3 : h - h // 3, w // 3 : w - w // 3]
    return float(middle.mean() - np.mean([c.mean() for c in corners]))


def only_numbers(grey: np.ndarray) -> np.ndarray:
    """For the cheating check: four plain bands that show width, height, average and contrast."""
    values = (grey.shape[1], grey.shape[0], grey.mean(), 2 * grey.std())
    bands = np.clip(np.round(values), 0, 255).astype(np.uint8)
    return np.repeat(np.repeat(bands, SIZE // 4)[:, None], SIZE, axis=1)
