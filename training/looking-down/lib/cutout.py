"""Cuts one head out of a picture as a small square. The site's cutout.ts does the same steps."""

import numpy as np

from .heads import BOTTOM, LEFT, RIGHT, TOP
from .settings import CUT_DOWN, CUT_SCALE, CUT_SIZE


def square_around(head: np.ndarray, width: int, height: int) -> tuple[float, float, float]:
    """Left, top and side of the square, in pixels. It also shows the shoulders and the desk."""
    left, right = head[LEFT] * width, head[RIGHT] * width
    top, bottom = head[TOP] * height, head[BOTTOM] * height
    longer = max(right - left, bottom - top)
    side = CUT_SCALE * longer
    middle_x, middle_y = (left + right) / 2, (top + bottom) / 2 + CUT_DOWN * longer
    return middle_x - side / 2, middle_y - side / 2, side


def _weights(start: float, side: float, pixels: int) -> tuple[int, np.ndarray]:
    """How much each old pixel along one side adds to each of the new pixels.

    A big square is shrunk, so each new pixel is the average of several points. Without that,
    details would be skipped. Points outside the picture use the nearest pixel at the edge.
    """
    points = max(1, int(np.ceil(side / CUT_SIZE)))
    at = start + (np.arange(CUT_SIZE * points) + 0.5) * side / (CUT_SIZE * points) - 0.5
    low = np.floor(at)
    share = at - low
    first = low.clip(0, pixels - 1).astype(int)
    second = (low + 1).clip(0, pixels - 1).astype(int)
    from_pixel = int(first.min())
    weights = np.zeros((CUT_SIZE, int(second.max()) - from_pixel + 1))
    new = np.repeat(np.arange(CUT_SIZE), points)
    np.add.at(weights, (new, first - from_pixel), (1 - share) / points)
    np.add.at(weights, (new, second - from_pixel), share / points)
    return from_pixel, weights


def cut_out(picture: np.ndarray, head: np.ndarray) -> np.ndarray:
    """A square of 128 by 128 pixels, as red, green, blue in whole numbers from 0 to 255."""
    height, width = picture.shape[:2]
    left, top, side = square_around(head, width, height)
    x, across = _weights(left, side, width)
    y, down = _weights(top, side, height)
    piece = picture[y : y + down.shape[1], x : x + across.shape[1]].astype(np.float64)
    square = np.einsum("ny,yxc,mx->nmc", down, piece, across, optimize=True)
    return np.floor(square + 0.5).astype(np.uint8)
