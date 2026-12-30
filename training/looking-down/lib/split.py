"""Decides what each picture is used for. A whole video is always on one side.

Pictures of one video look almost the same. If some were used for training and others for the
test, the model could remember the room, and the test would be too easy.
"""

import re
from typing import Literal

Side = Literal["training", "validation", "test", "left out"]

# The dataset's own "val" videos, plus 137, which was filmed in the same room as 133.
TEST = {4, 5, 17, 19, 20, 21, 33, 50, 133, 137, 141, 145}

# Six videos with the camera in front, at the back, or both. 11 and 12 show one room, so they
# stay together in training.
VALIDATION = {2, 6, 9, 18, 54, 136}

# Pictures without a video number, from a school that looks like the one in test video 50.
LEFT_OUT = {
    "0001004.jpg",
    "0001005.jpg",
    "0001006.jpg",
    "0001007.jpg",
    "0016015.jpg",
    "0016016.jpg",
    "0016026.jpg",
}


def video_of(name: str) -> int | None:
    """The number before "_" is the video. Pictures without one come from many places."""
    match = re.match(r"(\d+)_", name)
    return int(match[1]) if match else None


def side_of(name: str) -> Side:
    video = video_of(name)
    if video in TEST:
        return "test"
    if video in VALIDATION:
        return "validation"
    if video is None and name in LEFT_OUT:
        return "left out"
    return "training"
