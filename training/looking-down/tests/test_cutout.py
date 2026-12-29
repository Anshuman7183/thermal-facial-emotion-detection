import numpy as np
import pytest

from lib.cutout import cut_out, square_around
from lib.settings import CUT_SIZE


def head(left, top, right, bottom, width=1000, height=500):
    return np.array([left / width, top / height, right / width, bottom / height, 0.9, 7])


def test_the_square_is_bigger_than_the_head_and_a_little_lower():
    left, top, side = square_around(head(400, 200, 440, 250), 1000, 500)
    assert side == pytest.approx(1.7 * 50)
    assert left + side / 2 == pytest.approx(420)
    assert top + side / 2 == pytest.approx(225 + 0.2 * 50)


def test_a_flat_picture_stays_flat_even_past_the_edge():
    picture = np.full((500, 1000, 3), (10, 20, 30), np.uint8)
    for place in (head(0, 0, 60, 60), head(900, 400, 1000, 500), head(300, 100, 320, 125)):
        square = cut_out(picture, place)
        assert square.shape == (CUT_SIZE, CUT_SIZE, 3)
        assert np.allclose(square, (10, 20, 30))


def test_left_and_right_top_and_bottom_are_not_mixed_up():
    picture = np.zeros((500, 1000, 3), np.uint8)
    picture[:, 500:, 0] = 200  # Red on the right.
    picture[260:, :, 2] = 200  # Blue at the bottom.
    square = cut_out(picture, head(450, 200, 550, 300))
    assert square[64, 5, 0] < 1 < 199 < square[64, -5, 0]
    assert square[5, 64, 2] < 1 < 199 < square[-5, 64, 2]


def test_a_large_head_is_averaged_not_skipped():
    # Thin lines, one pixel on and one off. The average is grey everywhere.
    picture = np.zeros((900, 900, 3), np.uint8)
    picture[:, ::2] = 200
    square = cut_out(picture, head(200, 200, 700, 700, 900, 900))
    assert abs(square.mean() - 100) < 2
    assert square.std() < 45
