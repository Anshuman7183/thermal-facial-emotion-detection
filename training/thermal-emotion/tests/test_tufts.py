"""Made-up pictures only."""

from pathlib import Path

import numpy as np
import pytest

from lib.tufts import (
    FOLDER,
    PEOPLE,
    grey_of,
    load_tufts,
    middle_minus_corners,
    only_numbers,
    whole,
)


def put(folder: Path, person: int, expression: int, content: bytes) -> None:
    file = folder / FOLDER / str(person) / f"TD_IR_E_{expression}.jpg"
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_bytes(content)


def test_person_and_expression_come_from_the_name(tmp_path: Path) -> None:
    for person, expression in ((1, 2), (1, 3), (1, 4), (1, 5), (2, 1), (47, 1)):
        put(tmp_path, person, expression, f"{person} {expression}".encode())
    used, missing, copies = load_tufts(tmp_path)
    assert [(p.person, p.emotion) for p in used] == [(1, 1), (1, 2), (2, 0)]
    assert missing[:3] == ["1: 1", "2: 2", "2: 4"]
    assert len(missing) == 3 * len(PEOPLE) - 3
    assert copies == 0


def test_a_picture_with_two_labels_is_left_out(tmp_path: Path) -> None:
    put(tmp_path, 1, 1, b"same")
    put(tmp_path, 2, 1, b"same")
    put(tmp_path, 2, 2, b"other")
    used, _, copies = load_tufts(tmp_path)
    assert [(p.person, p.emotion) for p in used] == [(2, 1)]
    assert copies == 2


def test_grey_square_and_direction() -> None:
    grey = np.full((90, 60), 40, np.uint8)
    grey[20:80, 10:50] = 200
    assert (grey_of(np.repeat(grey[:, :, None], 3, 2)) == grey).all()
    assert whole(grey).shape == (160, 160)
    assert middle_minus_corners(grey) > 0 > middle_minus_corners(255 - grey)
    with pytest.raises(ValueError):
        grey_of(np.dstack([grey, grey // 2, grey]))


def test_the_check_shows_only_four_numbers() -> None:
    grey = np.random.default_rng(0).integers(0, 256, (90, 60)).astype(np.uint8)
    view = only_numbers(grey)
    assert view.shape == (160, 160)
    assert [int(view[row, 0]) for row in (0, 40)] == [60, 90]
    assert len(np.unique(view)) <= 4
    assert (view == only_numbers(np.sort(grey.ravel()).reshape(grey.shape))).all()
