"""Finds heads and their directions, step by step like the site does in apps/web/src/engine.

tests/test_heads.py checks that the numbers here are the same as in the site's settings.ts.
"""

import numpy as np

MODEL_SIZE = 640
HEAD, FIRST_DIRECTION, LAST_DIRECTION, FACE = 7, 8, 15, 16

HEAD_SCORE = 0.35
FACE_SCORE = 0.35
DIRECTION_SCORE = 0.3
DIRECTION_OVERLAP = 0.6
SAME_BOX_OVERLAP = 0.5
FRONT_STEPS = 1
BLUR_SCORE = 0.15
LARGE_PART_WIDTH = 0.54
ROOM_PART_WIDTH = 0.37
ROOM_PART_HEIGHT = 0.54
CUT_MARGIN = 2

# Columns of a table of boxes. Positions go from 0 (left, top) to 1 (right, bottom).
LEFT, TOP, RIGHT, BOTTOM, SCORE, KIND = range(6)

GROUPS = ("front", "away", "unsure")


def _grid(columns: int, rows: int, width: float, height: float) -> list[tuple[float, ...]]:
    def place(i: int, count: int, length: float) -> tuple[float, float]:
        if i == count - 1:
            return 1 - length, 1.0
        start = i * (1 - length) / (count - 1)
        return start, start + length

    parts = []
    for i in range(columns * rows):
        left, right = place(i % columns, columns, width)
        top, bottom = place(i // columns, rows, height)
        parts.append((left, top, right, bottom))
    return parts


WHOLE = (0.0, 0.0, 1.0, 1.0)
PARTS = {
    "small": [WHOLE],
    "large": [WHOLE, *_grid(2, 1, LARGE_PART_WIDTH, 1)],
    "room": [WHOLE, *_grid(3, 2, ROOM_PART_WIDTH, ROOM_PART_HEIGHT)],
}


def _line(start: float, length: float, size: int, pixels: int):
    """For each new pixel along one side: the two old pixels it lies between, and how far."""
    at = start + (np.arange(size) + 0.5) * length / size - 0.5
    first = np.floor(at).astype(int)
    share = (at - first).astype(np.float32)
    return first.clip(0, pixels - 1), (first + 1).clip(0, pixels - 1), share


def stretch(picture: np.ndarray, part=WHOLE, size: int = MODEL_SIZE) -> np.ndarray:
    """Stretches one part of a picture to a square, the way Chrome's canvas does."""
    height, width = picture.shape[:2]
    left, top, right, bottom = part
    a, b, share = _line(top * height, (bottom - top) * height, size, height)
    rows = picture[a] * (1 - share)[:, None, None] + picture[b] * share[:, None, None]
    a, b, share = _line(left * width, (right - left) * width, size, width)
    return rows[:, a] * (1 - share)[None, :, None] + rows[:, b] * share[None, :, None]


def to_boxes(output: np.ndarray, part) -> np.ndarray:
    """Moves the raw answers of one look onto the whole picture."""
    # The model also guesses adult, child, male and female. We never use those.
    rows = output[(output[:, KIND] >= HEAD) & (output[:, KIND] <= FACE)]
    rows = rows[rows[:, SCORE] >= BLUR_SCORE]
    left, top, right, bottom = part
    first, last = CUT_MARGIN, MODEL_SIZE - CUT_MARGIN
    cut = np.zeros(len(rows), bool)
    if left > 0:
        cut |= rows[:, LEFT] <= first
    if top > 0:
        cut |= rows[:, TOP] <= first
    if right < 1:
        cut |= rows[:, RIGHT] >= last
    if bottom < 1:
        cut |= rows[:, BOTTOM] >= last
    boxes = rows[~cut].astype(np.float64)
    boxes[:, [LEFT, RIGHT]] = left + boxes[:, [LEFT, RIGHT]] / MODEL_SIZE * (right - left)
    boxes[:, [TOP, BOTTOM]] = top + boxes[:, [TOP, BOTTOM]] / MODEL_SIZE * (bottom - top)
    return boxes


def overlap(box: np.ndarray, others: np.ndarray) -> np.ndarray:
    """Shared area divided by total area, for one box against a table of boxes."""
    wide = np.minimum(box[RIGHT], others[:, RIGHT]) - np.maximum(box[LEFT], others[:, LEFT])
    high = np.minimum(box[BOTTOM], others[:, BOTTOM]) - np.maximum(box[TOP], others[:, TOP])
    shared = wide.clip(0) * high.clip(0)

    def size(b):
        return (b[..., RIGHT] - b[..., LEFT]) * (b[..., BOTTOM] - b[..., TOP])

    return np.where(shared == 0, 0.0, shared / np.maximum(size(box) + size(others) - shared, 1e-12))


def merge_doubles(boxes: np.ndarray) -> np.ndarray:
    """Several looks can find the same head. Keeps the box with the higher score."""
    kept = np.empty((0, 6))
    for box in boxes[np.argsort(-boxes[:, SCORE], kind="stable")]:
        same_kind = kept[kept[:, KIND] == box[KIND]]
        if not (overlap(box, same_kind) > SAME_BOX_OVERLAP).any():
            kept = np.vstack([kept, box])
    return kept


def find_boxes(picture: np.ndarray, size: str, session) -> np.ndarray:
    """All boxes on one picture. `session` is an ONNX Runtime session of the site's head model."""
    found = []
    for part in PARTS[size]:
        values = stretch(picture, part).round().astype(np.float32) / 255
        (output,) = session.run(["output0"], {"images": values.transpose(2, 0, 1)[None]})
        found.append(to_boxes(output.reshape(-1, 6), part))
    return merge_doubles(np.vstack(found))


def counted_heads(boxes: np.ndarray) -> np.ndarray:
    """The heads that the page counts."""
    return boxes[(boxes[:, KIND] == HEAD) & (boxes[:, SCORE] > HEAD_SCORE)]


def steps_apart(a: int, b: int) -> int:
    steps = abs(a - b) % 8
    return min(steps, 8 - steps)


def group_of(head: np.ndarray, boxes: np.ndarray, board: int) -> str:
    """The rules that the site had before Stage 2B: front, away or unsure."""
    near = boxes[(boxes[:, KIND] >= FIRST_DIRECTION) & (boxes[:, KIND] <= LAST_DIRECTION)]
    near = near[overlap(head, near) > DIRECTION_OVERLAP]
    if not len(near) or near[:, SCORE].max() < DIRECTION_SCORE:
        return "unsure"
    direction = int(near[near[:, SCORE].argmax(), KIND]) - FIRST_DIRECTION

    faces = boxes[(boxes[:, KIND] == FACE) & (boxes[:, SCORE] > FACE_SCORE)]
    x, y = (faces[:, LEFT] + faces[:, RIGHT]) / 2, (faces[:, TOP] + faces[:, BOTTOM]) / 2
    inside = (x >= head[LEFT]) & (x <= head[RIGHT]) & (y >= head[TOP]) & (y <= head[BOTTOM])
    if steps_apart(direction, 0) <= 1 and not inside.any():
        return "unsure"
    return "front" if steps_apart(direction, board) <= FRONT_STEPS else "away"
