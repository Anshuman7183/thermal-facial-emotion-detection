import re

import numpy as np
import pytest

from lib import heads, settings
from lib.heads import FACE, FIRST_DIRECTION, HEAD, group_of, merge_doubles, stretch, to_boxes

SITE = settings.REPO / "apps/web/src/engine/settings.ts"


def test_the_numbers_are_the_same_as_on_the_site():
    site = dict(re.findall(r"export const (\w+) = ([\d._]+)", SITE.read_text(encoding="utf-8")))
    for name in (
        "HEAD_SCORE", "FACE_SCORE", "DIRECTION_SCORE", "DIRECTION_OVERLAP", "SAME_BOX_OVERLAP",
        "FRONT_STEPS", "BLUR_SCORE", "LARGE_PART_WIDTH", "ROOM_PART_WIDTH", "ROOM_PART_HEIGHT",
        "CUT_MARGIN",
    ):  # fmt: skip
        assert float(site[name]) == getattr(heads, name), name


def box(kind, score=0.9, left=0.4, top=0.4, right=0.5, bottom=0.5):
    return [left, top, right, bottom, score, kind]


@pytest.mark.parametrize(
    ("direction", "face", "board", "group"),
    [(0, True, 0, "front"), (1, True, 0, "front"), (2, True, 0, "away"), (0, False, 0, "unsure"),
     (4, False, 4, "front"), (4, False, 0, "away"), (7, True, 0, "front")],
)  # fmt: skip
def test_groups(direction, face, board, group):
    boxes = [box(HEAD), box(FIRST_DIRECTION + direction)]
    if face:
        boxes.append(box(FACE, 0.9, 0.42, 0.42, 0.48, 0.48))
    assert group_of(np.array(box(HEAD)), np.array(boxes), board) == group


def test_a_head_without_a_direction_is_unsure():
    assert group_of(np.array(box(HEAD)), np.array([box(HEAD)]), 0) == "unsure"


def test_the_same_head_seen_twice_is_kept_once():
    boxes = merge_doubles(np.array([box(HEAD, 0.6), box(HEAD, 0.8, 0.405), box(FACE, 0.5)]))
    assert sorted(boxes[:, heads.SCORE]) == [0.5, 0.8]


def test_a_box_cut_by_an_inner_edge_goes_away():
    row = np.array([[0, 100, 50, 200, 0.9, HEAD], [100, 100, 150, 200, 0.9, HEAD],
                    [100, 100, 150, 200, 0.9, 2]])  # fmt: skip
    assert len(to_boxes(row, (0.5, 0, 1, 1))) == 1
    assert len(to_boxes(row, heads.WHOLE)) == 2


def test_stretch_keeps_the_corners():
    picture = np.zeros((90, 160, 3), np.uint8)
    picture[45:, 80:] = 255
    square = stretch(picture)
    assert square[10, 10].max() == 0
    assert square[-10, -10].min() == 255
