import numpy as np
import pytest

from lib.prepare import (
    STYLES,
    Box,
    cross_pixels,
    fill_cross,
    find_head,
    load_tables,
    prepare,
    resize_weights,
    style_of,
    to_grey,
    to_square,
)

TABLES = load_tables()


@pytest.mark.parametrize("style", STYLES)
def test_every_colour_of_a_style_gets_its_own_warmth_back(style: str) -> None:
    table = TABLES[style]
    grey = to_grey(table[None].astype(np.uint8), table)[0].astype(int)
    assert (table[grey] == table).all()
    # Some neighbours share a colour. The longest such part, white in red-hot, is 15 steps.
    assert np.abs(grey - np.arange(256)).max() <= 14


@pytest.mark.parametrize("style", STYLES)
def test_the_style_is_read_from_the_printed_bar(style: str) -> None:
    picture = np.zeros((320, 240, 3), np.uint8)
    picture[80:250, 225:233] = TABLES[style][np.linspace(255, 0, 170).round().astype(int)][:, None]
    assert style_of(picture, TABLES) == style


def test_the_cross_disappears() -> None:
    grey = np.full((320, 240), 90, np.uint8)
    mask = cross_pixels()
    grey[mask] = 255
    assert (fill_cross(grey, mask) == 90).all()


def test_the_head_is_found_and_the_body_is_left_out() -> None:
    y, x = np.mgrid[:274, :190]
    grey = np.full((274, 190), 20, np.uint8)
    grey[((x - 90) / 40) ** 2 + ((y - 90) / 55) ** 2 < 1] = 220  # Head, 80 wide, starts at row 35.
    grey[200:, 20:170] = 70  # Clothes.
    box = find_head(grey)
    assert box is not None
    assert 30 <= box.top <= 36
    assert 140 <= box.bottom <= 160
    assert abs((box.left + box.right) / 2 - 90) <= 2
    assert 90 <= box.width <= 105


def test_an_empty_picture_has_no_head() -> None:
    assert find_head(np.zeros((274, 190), np.uint8)) is None


@pytest.mark.parametrize(("length", "size"), [(100, 160), (274, 160), (160, 160)])
def test_changing_the_size_keeps_the_average(length: int, size: int) -> None:
    weights = resize_weights(length, size)
    assert np.allclose(weights.sum(1), 1)
    assert np.allclose(weights.sum(0), size / length)


def test_a_tall_box_is_filled_at_the_sides_and_not_stretched() -> None:
    grey = np.zeros((274, 190), np.uint8)
    grey[:100] = 200
    square = to_square(grey, Box(0, 0, 80, 160), 160)
    assert square.shape == (160, 160)
    assert (square[:, :40] == 125).all() and (square[:, 120:] == 125).all()
    assert (square[:100, 40:120] == 200).all() and (square[100:, 40:120] == 0).all()


def test_nothing_printed_reaches_the_model() -> None:
    rng = np.random.default_rng(0)
    picture = np.full((320, 240, 3), 40, np.uint8)
    changed = picture.copy()
    changed[:46] = rng.integers(0, 256, (46, 240, 3))
    changed[:, 190:] = rng.integers(0, 256, (320, 50, 3))
    changed[cross_pixels()] = 255
    first, second = (prepare(p, TABLES["white-hot"])[0] for p in (picture, changed))
    assert (first == second).all()
