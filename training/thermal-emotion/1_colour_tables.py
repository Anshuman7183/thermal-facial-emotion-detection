"""Builds one table of 256 colours for each style, from the colour bars of all its pictures."""

import json

import numpy as np
from PIL import Image

from lib.dataset import load_pictures
from lib.prepare import STYLES, TABLES_FILE

# The inside of the bar in the 240 by 320 picture.
ROWS, COLUMNS = slice(80, 250), slice(225, 233)

bars: dict[str, list[np.ndarray]] = {style: [] for style in STYLES}
for picture in load_pictures():
    rgb = np.asarray(Image.open(picture.path).convert("RGB"))
    bars[picture.style].append(np.median(rgb[ROWS, COLUMNS], axis=1))

tables = {}
for style, found in bars.items():
    bar = np.median(found, axis=0)[::-1]
    print(style, len(found), "largest difference:", np.abs(np.array(found) - bar[::-1]).max())
    at = np.linspace(0, len(bar) - 1, 256)
    colours = [np.interp(at, np.arange(len(bar)), bar[:, c]) for c in range(3)]
    tables[style] = np.stack(colours, 1).round().astype(int).tolist()
TABLES_FILE.write_text(json.dumps(tables, separators=(",", ":")) + "\n")
