"""Prepares every picture once, and makes contact sheets to look at. All stays outside the repo."""

import json
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image

from lib.dataset import DATA, EMOTIONS, Picture, load_pictures
from lib.prepare import SIZE, Box, cut_grey, find_head, load_tables, style_of, to_square

STRIP = (48, 240)


def work(picture: Picture) -> tuple[np.ndarray, np.ndarray, np.ndarray, list[int], bool, str]:
    rgb = np.asarray(Image.open(picture.path).convert("RGB"))
    tables = load_tables()
    style = style_of(rgb, tables)
    grey = cut_grey(rgb, tables[style])
    everything = Box(0, 0, grey.shape[1], grey.shape[0])
    head = find_head(grey)
    box = head or everything
    outside = grey.copy()
    outside[box.top : box.bottom, box.left : box.right] = 0
    # Only the printed strip at the top: temperature, date, time and battery.
    strip = np.asarray(Image.fromarray(rgb[:46]).convert("L").resize(STRIP[::-1]))
    return (
        to_square(grey, box),
        to_square(outside, everything),
        strip,
        [box.left, box.top, box.right, box.bottom],
        head is not None,
        style,
    )


if __name__ == "__main__":
    pictures = load_pictures()
    used = [p for p in pictures if p.person]
    print(len(pictures), "pictures,", len(used), "used,", len(pictures) - len(used), "left out")
    with ProcessPoolExecutor(10) as pool:
        rows = list(pool.map(work, used, chunksize=20))
    heads, outside, strips, boxes, found, styles = zip(*rows, strict=True)
    print("head not found, whole picture used:", len(found) - sum(found))
    np.savez_compressed(
        DATA / "prepared.npz",
        head=np.stack(heads),
        outside=np.stack(outside),
        strip=np.stack(strips),
        emotion=np.array([EMOTIONS.index(p.emotion) for p in used]),
        person=np.array([p.person for p in used]),
        style=np.array(styles),
        box=np.array(boxes),
        found=np.array(found),
    )
    summary = {
        "pictures": len(pictures),
        "used": len(used),
        "left_out": len(pictures) - len(used),
        "head_not_found": len(found) - sum(found),
        "other_style_than_folder": sum(s != p.style for s, p in zip(styles, used, strict=True)),
        "for_each_person": [sum(p.person == n for p in used) for n in range(1, 11)],
        "for_each_emotion": {e: sum(p.emotion == e for p in used) for e in EMOTIONS},
    }
    (DATA / "summary.json").write_text(json.dumps(summary, indent=2))
    print(summary)

    sheets = DATA / "sheets"
    sheets.mkdir(exist_ok=True)
    order = np.random.default_rng(0).permutation(len(used))
    wrong = [i for i in range(len(used)) if not found[i]]
    for name, chosen, source in (
        ("heads-1", order[:96], heads),
        ("heads-2", order[96:192], heads),
        ("not-found", wrong[:96], heads),
        ("outside", order[:96], outside),
    ):
        sheet = Image.new("L", (12 * (SIZE + 4), 8 * (SIZE + 4)))
        for place, i in enumerate(chosen):
            at = (place % 12 * (SIZE + 4), place // 12 * (SIZE + 4))
            sheet.paste(Image.fromarray(source[i]), at)
        sheet.save(sheets / f"{name}.png")
