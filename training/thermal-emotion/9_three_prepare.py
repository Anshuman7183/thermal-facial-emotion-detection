"""Puts the Mendeley and the Tufts pictures together for the test with three emotions.

Prints numbers only. The contact sheets are for Anshuman, and stay outside the repo.
"""

import json
import sys

import numpy as np
from PIL import Image

from lib.dataset import DATA
from lib.dataset import EMOTIONS as OLD
from lib.prepare import SIZE
from lib.three import EMOTIONS, MENDELEY, TUFTS
from lib.tufts import FIRST_NUMBER, grey_of, load_tufts, middle_minus_corners, only_numbers, whole

FOLDER = DATA.parent / "tufts"
ACROSS = 14

used, missing, copies = load_tufts(FOLDER)
greys = [grey_of(np.asarray(Image.open(p.path).convert("RGB"))) for p in used]
sizes = np.array([g.shape for g in greys])
warm = np.array([middle_minus_corners(g) for g in greys])
print("Tufts:", len(used), "pictures,", len({p.person for p in used}), "people")
print("missing (person: expression):", missing)
print("left out because the same picture has two labels:", copies)
print("height, width: min", sizes.min(0), "median", np.median(sizes, 0), "max", sizes.max(0))
print("face darker than the corners above it:", int((warm < 0).sum()), "of", len(warm))
for i, name in enumerate(EMOTIONS):
    print(
        name,
        "average brightness",
        np.mean([g.mean() for g, p in zip(greys, used, strict=True) if p.emotion == i]).round(1),
    )
if (warm < 0).mean() > 0.1:
    sys.exit("Warmer may not be brighter here. Look before going on.")

old = np.load(DATA / "prepared.npz")
new_number = {OLD.index(a): i for i, a in enumerate(("natural", "happy", "surprise"))}
keep = np.isin(old["emotion"], list(new_number))
heads = np.stack([whole(g) for g in greys])
np.savez(
    DATA / "three.npz",
    head=np.concatenate([old["head"][keep], heads]),
    outside=np.concatenate([old["outside"][keep], np.stack([only_numbers(g) for g in greys])]),
    emotion=np.concatenate(
        [[new_number[e] for e in old["emotion"][keep]], [p.emotion for p in used]]
    ),
    person=np.concatenate([old["person"][keep], [FIRST_NUMBER + p.person for p in used]]),
    dataset=np.repeat([MENDELEY, TUFTS], [keep.sum(), len(used)]),
)
summary = {
    "mendeley": {"people": len(np.unique(old["person"][keep])), "pictures": int(keep.sum())},
    "tufts": {
        "people": len({p.person for p in used}),
        "pictures": len(used),
        "missing": len(missing),
        "copies_left_out": copies,
    },
}
(DATA / "three-summary.json").write_text(json.dumps(summary, indent=2))
print(summary)

sheets = DATA / "sheets"
sheets.mkdir(exist_ok=True)
for i, name in enumerate(EMOTIONS):
    chosen = [n for n, p in enumerate(used) if p.emotion == i]
    small = SIZE // 2
    sheet = Image.new("L", (ACROSS * (small + 4), -(-len(chosen) // ACROSS) * (small + 4)))
    for place, n in enumerate(chosen):
        at = (place % ACROSS * (small + 4), place // ACROSS * (small + 4))
        sheet.paste(Image.fromarray(heads[n]).resize((small, small)), at)
    sheet.save(sheets / f"tufts-{i + 1}-{name}.png")
