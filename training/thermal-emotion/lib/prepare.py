"""Turns a thermal picture into the grey square that the model sees. Uses NumPy only.

The website does the same in TypeScript, and a test there compares the two. So every step here
is simple arithmetic, with no picture library.
"""

import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np

# The part of a 240 by 320 picture with nothing printed on it.
TOP, BOTTOM, LEFT, RIGHT = 46, 320, 0, 190
SIZE = 160
STYLES = ("iceblue", "iron", "rainbow", "red-hot", "white-hot")
TABLES_FILE = Path(__file__).parent.parent / "model" / "colour-tables.json"


@dataclass(frozen=True)
class Box:
    left: int
    top: int
    right: int
    bottom: int

    @property
    def width(self) -> int:
        return self.right - self.left

    @property
    def height(self) -> int:
        return self.bottom - self.top


def load_tables() -> dict[str, np.ndarray]:
    """For each style, 256 colours from the coldest to the warmest."""
    return {k: np.array(v, np.int32) for k, v in json.loads(TABLES_FILE.read_text()).items()}


def to_grey(rgb: np.ndarray, table: np.ndarray) -> np.ndarray:
    """Each pixel gets the place of the nearest colour in the table: 0 is cold, 255 is warm."""
    colours, where = np.unique(rgb.reshape(-1, 3), axis=0, return_inverse=True)
    grey = np.empty(len(colours), np.uint8)
    for start in range(0, len(colours), 4096):
        part = colours[start : start + 4096].astype(np.int32)
        grey[start : start + 4096] = ((part[:, None] - table[None]) ** 2).sum(2).argmin(1)
    return grey[where.reshape(-1)].reshape(rgb.shape[:2])


def style_of(rgb: np.ndarray, tables: dict[str, np.ndarray]) -> str:
    """The style of the printed colour bar. Twelve pictures are in the folder of another style."""
    bar = np.median(rgb[80:250, 225:233], axis=1)[::-1]
    at = np.linspace(0, 255, len(bar)).round().astype(int)
    return min(tables, key=lambda style: float(np.abs(bar - tables[style][at]).mean()))


def cross_pixels() -> np.ndarray:
    """The pixels of the cross and its dark edge, as a mask for the whole 240 by 320 picture."""
    mask = np.zeros((320, 240), bool)
    mask[158:162, 105:135] = True
    mask[145:175, 118:122] = True
    mask[152:168, 112:128] = True
    return mask


def fill_cross(grey: np.ndarray, mask: np.ndarray) -> np.ndarray:
    """Fills the masked pixels from the outside in, each with the average of its neighbours."""
    values = grey.astype(np.int32)
    empty = mask.copy()
    while empty.any():
        padded = np.pad(np.where(empty, 0, values), 1)
        known = np.pad((~empty).astype(np.int32), 1)
        total = np.zeros(grey.shape, np.int32)
        count = np.zeros(grey.shape, np.int32)
        for dy in (0, 1, 2):
            for dx in (0, 1, 2):
                rows, columns = slice(dy, dy + grey.shape[0]), slice(dx, dx + grey.shape[1])
                total += padded[rows, columns]
                count += known[rows, columns]
        now = empty & (count > 0)
        values[now] = (2 * total[now] + count[now]) // (2 * count[now])
        empty &= ~now
    return values.astype(np.uint8)


def warm_limit(grey: np.ndarray) -> int:
    """Otsu's method: the value that best splits the picture into cold and warm."""
    counts = np.bincount(grey.ravel(), minlength=256).astype(np.float64)
    below = counts.cumsum()
    total = (counts * np.arange(256)).cumsum()
    above = below[-1] - below
    with np.errstate(divide="ignore", invalid="ignore"):
        spread = below * above * (total / below - (total[-1] - total) / above) ** 2
    return int(np.nanargmax(np.where(np.isfinite(spread), spread, -1)))


def largest_area(warm: np.ndarray) -> np.ndarray:
    """The largest group of warm pixels that touch each other, side by side."""
    height, width = warm.shape
    label = np.zeros(warm.shape, np.int32)
    best, best_size, name = 0, 0, 0
    flat, seen = warm.ravel(), label.ravel()
    for start in np.flatnonzero(flat):
        if seen[start]:
            continue
        name += 1
        seen[start] = name
        stack, size = [int(start)], 0
        while stack:
            at = stack.pop()
            size += 1
            x = at % width
            for to, inside in (
                (at - 1, x > 0),
                (at + 1, x < width - 1),
                (at - width, at >= width),
                (at + width, at < width * (height - 1)),
            ):
                if inside and flat[to] and not seen[to]:
                    seen[to] = name
                    stack.append(to)
        if size > best_size:
            best, best_size = name, size
    return label == best if best else np.zeros_like(warm)


def find_head(grey: np.ndarray) -> Box | None:
    """The box around the head in the cut picture. None when the result is clearly wrong."""
    area = largest_area(grey > warm_limit(grey))
    rows = np.flatnonzero(area.sum(1) >= 8)
    if len(rows) < 40:
        return None
    top = int(rows[0])
    width, middle = 80.0, 0.0
    for _ in range(4):
        # From the forehead to the mouth. Lower down come the neck and the shoulders.
        part = area[top + round(0.25 * width) : top + round(1.1 * width)]
        edges = [(int(r.argmax()), len(r) - int(r[::-1].argmax())) for r in part if r.any()]
        if not edges:
            return None
        width = float(np.median([right - left for left, right in edges]))
        middle = float(np.median([(right + left) / 2 for left, right in edges]))
    if width < 45:
        return None
    box = Box(
        max(0, round(middle - 0.65 * width)),
        max(0, top - round(0.05 * width)),
        min(grey.shape[1], round(middle + 0.65 * width)),
        min(grey.shape[0], top - round(0.05 * width) + round(1.5 * width)),
    )
    return box if box.width >= 50 and box.height >= 60 else None


def resize_weights(length: int, size: int) -> np.ndarray:
    """How much of each old pixel is in each new one. Works for making smaller and larger."""
    edges = np.arange(size + 1) * length / size
    pixels = np.arange(length)
    low = np.maximum(edges[:-1, None], pixels[None])
    high = np.minimum(edges[1:, None], pixels[None] + 1)
    return np.maximum(0, high - low) * size / length


def to_square(grey: np.ndarray, box: Box, size: int = SIZE) -> np.ndarray:
    """Cuts out the box, fills it to a square with its own average, and changes the size."""
    part = grey[box.top : box.bottom, box.left : box.right]
    side = max(part.shape)
    fill = int(part.astype(np.int64).sum() * 2 + part.size) // (2 * part.size)
    square = np.full((side, side), fill, np.float64)
    y, x = (side - part.shape[0]) // 2, (side - part.shape[1]) // 2
    square[y : y + part.shape[0], x : x + part.shape[1]] = part
    weights = resize_weights(side, size)
    return np.floor(weights @ square @ weights.T + 0.5).astype(np.uint8)


def cut_grey(rgb: np.ndarray, table: np.ndarray) -> np.ndarray:
    """The part without print, in grey and without the cross."""
    grey = to_grey(rgb[TOP:BOTTOM, LEFT:RIGHT], table)
    return fill_cross(grey, cross_pixels()[TOP:BOTTOM, LEFT:RIGHT])


def prepare(rgb: np.ndarray, table: np.ndarray) -> tuple[np.ndarray, Box, bool]:
    """The grey square, the box in the cut picture, and if the head was found."""
    grey = cut_grey(rgb, table)
    head = find_head(grey)
    box = head or Box(0, 0, grey.shape[1], grey.shape[0])
    return to_square(grey, box), box, head is not None
