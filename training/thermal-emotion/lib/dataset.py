"""Finds the pictures, and who is in each one. The dataset stays outside the repo."""

import hashlib
import os
from dataclasses import dataclass
from pathlib import Path

DATA = Path(
    os.environ.get(
        "THERMAL_EMOTION_DATA",
        Path(__file__).parents[4] / "thermal-facial-data" / "thermal-emotion",
    )
)
EMOTIONS = ("natural", "happy", "sad", "angry", "surprise")
_EMOTION_FOLDERS = dict(zip(("natural", "happy", "sad", "angry", "surpise"), EMOTIONS, strict=True))
_STYLE_FOLDERS = {
    "ICEBLUE": "iceblue",
    "IRON": "iron",
    "IRNBOW": "iron",  # A spelling mistake in the dataset.
    "RAINBOW": "rainbow",
    "Red Hot": "red-hot",
    "White Hot": "white-hot",
}


@dataclass(frozen=True)
class Picture:
    path: Path
    emotion: str
    style: str
    # None when the same file is in no person's folder, or in the folders of two people.
    person: int | None


def _hash(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def match(emotions: dict[Path, str], people: dict[Path, str]) -> dict[Path, int | None]:
    """Says who is in each emotion picture, from the hashes of the files."""
    found: dict[str, set[int]] = {}
    for path, name in people.items():
        found.setdefault(name, set()).add(int(path.parts[-3]))
    result = {}
    for path, name in emotions.items():
        who = found.get(name, set())
        result[path] = next(iter(who)) if len(who) == 1 else None
    return result


def load_pictures(folder: Path = DATA) -> list[Picture]:
    emotions = {p: _hash(p) for p in sorted((folder / "emotion").rglob("*.bmp"))}
    people = {p: _hash(p) for p in sorted((folder / "people").rglob("*.bmp"))}
    return [
        Picture(p, _EMOTION_FOLDERS[p.parts[-3]], _STYLE_FOLDERS[p.parts[-2]], who)
        for p, who in match(emotions, people).items()
    ]
