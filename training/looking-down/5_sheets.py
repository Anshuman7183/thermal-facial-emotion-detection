"""Step 5. Makes numbered sheets of heads, which Claude (an AI) looks at and marks.

    uv run python 5_sheets.py validation
    uv run python 5_sheets.py chance
    uv run python 5_sheets.py unsure      (after 6_first_model.py)

The answers go in a text file beside the list of heads: one letter for each head, in order.
d is looking down, n is not looking down, x is can't tell. Sheets and marks stay outside the repo.
"""

import json
import sys

import numpy as np
from PIL import Image, ImageDraw

from lib.settings import CUTS, MARKS, SHEETS

ACROSS, DOWN = 10, 8
SIDE = 150  # The size of one head on the sheet, in pixels.
LINE = 14  # Room for the number above it.
UNSURE = 600


def choose(name: str) -> tuple[str, np.ndarray]:
    """The part of the data, and the rows of the heads to mark, in a mixed order."""
    random = np.random.default_rng(20261230)
    if name == "unsure":
        table = np.load(CUTS / "training-table.npy")
        score = np.load(CUTS / "first-model.npy")
        rows = np.flatnonzero(~table["by_chance"])
        # The heads that the first model is least sure about, and never more than 40 of one video.
        rows = rows[np.argsort(np.abs(score[rows] - 0.5))]
        chosen, count = [], {}
        for row in rows:
            video = int(table["video"][row])
            most = 120 if video == -1 else 40
            if count.get(video, 0) < most:
                chosen.append(row)
                count[video] = count.get(video, 0) + 1
            if len(chosen) == UNSURE:
                break
        return "training", random.permutation(chosen)
    part = "validation" if name == "validation" else "training"
    table = np.load(CUTS / f"{part}-table.npy")
    return part, random.permutation(np.flatnonzero(table["by_chance"]))


def main():
    name = sys.argv[1]
    part, rows = choose(name)
    squares = np.load(CUTS / f"{part}.npy", mmap_mode="r")
    MARKS.mkdir(exist_ok=True)
    SHEETS.mkdir(exist_ok=True)
    plan = MARKS / f"{name}.json"
    if plan.exists():
        sys.exit(f"{plan} is already there. The marks belong to it, so it is not made again.")
    plan.write_text(json.dumps({"part": part, "rows": [int(row) for row in rows]}))

    each = ACROSS * DOWN
    for sheet in range(0, len(rows), each):
        paper = Image.new("RGB", (ACROSS * SIDE, DOWN * (SIDE + LINE)), "white")
        draw = ImageDraw.Draw(paper)
        for place, row in enumerate(rows[sheet : sheet + each]):
            x, y = place % ACROSS * SIDE, place // ACROSS * (SIDE + LINE)
            head = Image.fromarray(squares[row]).resize((SIDE - 4, SIDE), Image.Resampling.BICUBIC)
            paper.paste(head, (x, y + LINE))
            draw.text((x + 2, y + 1), str(place + 1), fill="black")
        paper.save(SHEETS / f"{name}-{sheet // each + 1:02}.jpg", quality=92)
    print(name, len(rows), "heads on", -(-len(rows) // each), "sheets")


if __name__ == "__main__":
    main()
