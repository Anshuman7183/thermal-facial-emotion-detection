"""Writes what Python and the final model make of made-up pictures. The site's tests compare."""

import json
from pathlib import Path

import numpy as np
import onnxruntime

from lib.prepare import (
    BOTTOM,
    LEFT,
    RIGHT,
    TOP,
    Box,
    cross_pixels,
    fill_cross,
    load_tables,
    to_grey,
    to_square,
)

MODEL = Path(__file__).parent / "model"
SITE = Path(__file__).parents[2] / "apps" / "web" / "src" / "thermal"
file = MODEL / json.loads((MODEL / "model.json").read_text())["file"]
session = onnxruntime.InferenceSession(file, providers=["CPUExecutionProvider"])
rng = np.random.default_rng(0)
cases = []
for style, table in load_tables().items():
    # The browser's test makes the same picture from this short recipe.
    a, b, c = (int(v) for v in rng.integers(3, 40, 3))
    y, x = np.mgrid[:320, :240]
    place = (x * a + y * b + (x * y) // c) % 256
    rgb = table[place].astype(np.uint8)
    rgb[::7, ::5] = [a * 6, b * 6, c * 6]  # Colours that are not in the table.
    grey = to_grey(rgb, table)
    grey[TOP:BOTTOM, LEFT:RIGHT] = fill_cross(
        grey[TOP:BOTTOM, LEFT:RIGHT], cross_pixels()[TOP:BOTTOM, LEFT:RIGHT]
    )
    left, top = (int(v) for v in rng.integers(0, 40, 2))
    right, bottom = left + int(rng.integers(60, 150)), TOP + top + int(rng.integers(90, 230))
    box = Box(left, TOP + top, right, min(bottom, 320))
    square = to_square(grey, box)
    scores = session.run(None, {"picture": square[None, None].astype(np.float32)})[0][0]
    cases.append(
        {
            "style": style,
            "recipe": [a, b, c],
            "box": [box.left, box.top, box.right, box.bottom],
            "square": square.ravel()[::37].tolist(),
            "sum": int(square.sum()),
            "scores": [round(float(s), 4) for s in scores],
        }
    )
(SITE / "python-numbers.json").write_text(json.dumps(cases) + "\n", newline="\n")
for name in ("colour-tables", "results"):
    (SITE / f"{name}.json").write_text((MODEL / f"{name}.json").read_text(), newline="\n")
