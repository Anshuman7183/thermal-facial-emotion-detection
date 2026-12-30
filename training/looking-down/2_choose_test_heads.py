"""Step 2. Draws the test heads by chance, before any model exists, and fixes their order.

It never looks at an answer: only at which heads the page counts, and how wide they are.
"""

import json

import numpy as np
import onnxruntime as ort
from PIL import Image

from lib.heads import (
    BOTTOM,
    LEFT,
    RIGHT,
    TOP,
    counted_heads,
    find_boxes,
    merge_doubles,
)
from lib.settings import HEAD_MODEL, HEADS, MARKS, PICTURES, SMALLEST_HEAD
from lib.split import TEST, side_of, video_of

HEADS_PER_VIDEO = 37  # 12 videos, so 444 heads.
REPEATS = 40  # Shown a second time, to see how often the marker agrees with themselves.
random = np.random.default_rng(20261230)

saved = np.load(HEADS)
pictures, boxes = saved["pictures"], saved["boxes"]
test = [i for i, p in enumerate(pictures) if side_of(p.split("/")[1]) == "test"]
widths = {i: Image.open(PICTURES / "images" / pictures[i]).width for i in test}

heads, too_small, found = [], 0, 0
for video in sorted(TEST):
    choices = []
    for i in test:
        if video_of(pictures[i].split("/")[1]) != video:
            continue
        for head in counted_heads(boxes[boxes[:, 0] == i][:, 1:]):
            found += 1
            if (head[RIGHT] - head[LEFT]) * widths[i] < SMALLEST_HEAD:
                too_small += 1
            else:
                choices.append({"picture": str(pictures[i]), "video": video, "head": head.tolist()})
    chosen = random.choice(len(choices), HEADS_PER_VIDEO, replace=False)
    heads += [choices[c] for c in chosen]
print(f"{found} heads in the test pictures, {too_small} under {SMALLEST_HEAD} pixels wide")

# The second look comes at least 60 heads after the first one.
order = random.permutation(len(heads)).tolist()
again = random.choice(order[:300], REPEATS, replace=False).tolist()
tail = order[360:] + again
order = order[:360] + [tail[i] for i in random.permutation(len(tail))]

# One picture from each video, with every box that any of the three class sizes finds.
session = ort.InferenceSession(HEAD_MODEL)
rooms = []
for video in sorted(TEST):
    names = [str(pictures[i]) for i in test if video_of(pictures[i].split("/")[1]) == video]
    name = str(random.choice(names))
    picture = np.asarray(Image.open(PICTURES / "images" / name).convert("RGB"))
    by_size = {
        size: counted_heads(find_boxes(picture, size, session))
        for size in ("small", "large", "room")
    }
    together = merge_doubles(np.vstack(list(by_size.values())))
    rooms.append(
        {
            "picture": name,
            "video": video,
            "boxes": together[:, [LEFT, TOP, RIGHT, BOTTOM]].tolist(),
            "found_by": {size: table.tolist() for size, table in by_size.items()},
        }
    )

MARKS.mkdir(parents=True, exist_ok=True)
plan = MARKS / "test-plan.json"
if plan.exists():
    raise SystemExit("The test heads were already chosen. They stay as they are.")
plan.write_text(json.dumps({"heads": heads, "order": order, "rooms": rooms}))
print(f"{len(heads)} heads, {len(order)} to mark, {len(rooms)} whole pictures")
print("Boxes in the whole pictures:", [len(room["boxes"]) for room in rooms])
