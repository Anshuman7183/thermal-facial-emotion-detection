"""Step 11. Counts found, missed and false heads for each class size, in 12 whole pictures.

    uv run python 11_heads_found.py <folder with the marks>

The first time, the whole pictures were saved without the marker looking at them, so the table that
step 9 made was thrown away. The pictures were marked again, and this script counts them. It uses
the same function as step 9, and has nothing to do with the "looking down" model.
"""

import json
import sys
from pathlib import Path

import numpy as np

from lib.heads import overlap
from lib.scoring import heads_found
from lib.settings import MARKS


def main():
    rooms = json.loads((MARKS / "test-plan.json").read_text())["rooms"]
    marks = json.loads((Path(sys.argv[1]) / "test-marks.json").read_text())["rooms"]
    if len(marks) != len(rooms) or not all(room and room["finished"] for room in marks):
        sys.exit("Some whole pictures are not finished yet.")
    clicks = [(len(room["wrong"]), len(room["missed"])) for room in marks]
    print("Clicks (not a head, missed):", clicks)
    print("| Class size | Heads | Found | Missed | False |\n| --- | --- | --- | --- | --- |")
    for size, name in (("small", "Small class"), ("large", "Large class"), ("room", "Large room")):
        total = np.zeros(4, int)
        for room, clicked in zip(rooms, marks, strict=True):
            together = np.array(room["boxes"])
            boxes = np.array(room["found_by"][size]).reshape(-1, 6)
            partner = [int(overlap(box, together).argmax()) for box in boxes]
            counts = heads_found(
                partner, set(clicked["wrong"]), len(together), len(clicked["missed"])
            )
            total += list(counts.values())
        heads, found, missed, false = total.tolist()
        print(f"| {name} | {heads} | {found} ({100 * found / heads:.0f}%) | {missed} | {false} |")


if __name__ == "__main__":
    main()
