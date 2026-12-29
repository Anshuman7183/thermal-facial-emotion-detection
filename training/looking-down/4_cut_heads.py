"""Step 4. Cuts out the heads for training and validation. Never touches a test picture."""

from collections import defaultdict
from multiprocessing import Pool

import numpy as np
from PIL import Image

from lib.cutout import cut_out
from lib.heads import LEFT, RIGHT, counted_heads
from lib.marks import NO_MARK, marks_for_heads, read_marks
from lib.settings import CUT_SIZE, CUTS, HEADS, PICTURES, SMALLEST_HEAD
from lib.split import VALIDATION, side_of, video_of

FOR_VALIDATION = 67  # From each of the 6 videos, so 402.
FOR_MARKING = 16  # By chance from each training video.
FOR_MARKING_NO_VIDEO = 200  # By chance from the pictures without a video number.
UNMARKED = 6  # From each training picture: heads that the dataset has no mark for.


def heads_of(job):
    """All heads of one picture that are wide enough, and what the dataset says about them."""
    name, heads = job
    side, file = name.split("/")
    width = Image.open(PICTURES / "images" / name).width
    pixels = (heads[:, RIGHT] - heads[:, LEFT]) * width
    text = (PICTURES / "labels" / side / file).with_suffix(".txt").read_text()
    marks = marks_for_heads(heads, read_marks(text))
    wide = pixels >= SMALLEST_HEAD
    return heads[wide], pixels[wide], marks[wide]


def cut(job):
    name, heads = job
    picture = np.asarray(Image.open(PICTURES / "images" / name).convert("RGB"))
    return [cut_out(picture, head) for head in heads]


def main():
    saved = np.load(HEADS)
    names, boxes = saved["pictures"].tolist(), saved["boxes"]
    starts = np.searchsorted(boxes[:, 0], np.arange(len(names) + 1))
    jobs = [
        (name, counted_heads(boxes[starts[i] : starts[i + 1], 1:]))
        for i, name in enumerate(names)
        if side_of(name.split("/")[1]) in ("training", "validation")
    ]
    random = np.random.default_rng(20261230)
    CUTS.mkdir(parents=True, exist_ok=True)

    with Pool(4) as pool:
        tables = pool.map(heads_of, jobs, chunksize=16)
        rows = defaultdict(list)
        for (name, _), (heads, pixels, marks) in zip(jobs, tables, strict=True):
            file = name.split("/")[1]
            for head, wide, mark in zip(heads, pixels, marks, strict=True):
                video = video_of(file)
                row = (name, -1 if video is None else video, wide, mark, False, *head[:4])
                rows[side_of(file)].append(row)

        for side, found in rows.items():
            table = np.array(
                found,
                [("picture", "U40"), ("video", int), ("width", float), ("mark", int)]
                + [("by_chance", bool)]
                + [(place, float) for place in ("left", "top", "right", "bottom")],
            )
            for video in np.unique(table["video"]):
                here = np.flatnonzero(table["video"] == video)
                count = FOR_MARKING_NO_VIDEO if video == -1 else FOR_MARKING
                if side == "validation":
                    count = FOR_VALIDATION
                table["by_chance"][random.choice(here, min(count, len(here)), replace=False)] = True

            keep = table["by_chance"].copy()
            if side == "training":
                keep |= table["mark"] != NO_MARK
                for name in np.unique(table["picture"]):
                    here = np.flatnonzero((table["picture"] == name) & ~keep)
                    keep[random.choice(here, min(UNMARKED, len(here)), replace=False)] = True
            print(side, "heads:", len(table), "kept:", keep.sum(), "by chance:", end=" ")
            table = table[keep]
            print(table["by_chance"].sum(), "bow:", (table["mark"] == 1).sum(), end=" ")
            print("turned:", (table["mark"] == 0).sum(), "videos:", len(np.unique(table["video"])))

            pictures = list(dict.fromkeys(table["picture"].tolist()))
            work = []
            for name in pictures:
                t = table[table["picture"] == name]
                work.append((name, np.column_stack([t["left"], t["top"], t["right"], t["bottom"]])))
            # Written piece by piece, because all of them together need a lot of memory.
            shape = (len(table), CUT_SIZE, CUT_SIZE, 3)
            squares = np.lib.format.open_memmap(CUTS / f"{side}.npy", "w+", np.uint8, shape)
            done = 0
            for part in pool.imap(cut, work, chunksize=8):
                squares[done : done + len(part)] = part
                done += len(part)
            assert done == len(table)
            squares.flush()
            np.save(CUTS / f"{side}-table.npy", table)
        assert set(np.unique(np.load(CUTS / "validation-table.npy")["video"])) == VALIDATION


if __name__ == "__main__":
    main()
