"""Every number and folder that the scripts share."""

import os
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]

# The pictures show real children, so everything made from them stays outside the repo.
DATA = Path(os.environ.get("LOOKING_DOWN_DATA", REPO.parent / "thermal-facial-data/looking-down"))
ZIP = DATA / "download/scb.zip"
ZIP_BYTES = 315_224_668
ZIP_SHA256 = "a0fdd6637fb286cbc5d3de83c09f4143686eab0da4d92e4d8007b6b14b3ca828"
PICTURES = DATA / "dataset/SCB_BowTurnHead_20250509/SCB5-Turn-Bow-Head-2024-9-17"
HEADS = DATA / "heads.npz"
CUTS = DATA / "cuts"
MARKS = DATA / "marks"
SHEETS = DATA / "sheets"
RUNS = DATA / "runs"

# The same head model as on the site.
HEAD_MODEL = REPO / "apps/web/public/models/deimv2-wholebody34-n-901f2b00.onnx"

# The cut-out. The site uses the same three numbers in apps/web/src/engine/settings.ts.
CUT_SIZE = 128  # The model sees a square of this many pixels.
CUT_SCALE = 1.7  # The square is this many times the head's longer side.
CUT_DOWN = 0.2  # It moves down by this share of the head's longer side.
SMALLEST_HEAD = 18  # Heads that are fewer pixels wide are left out.
