"""Step 10. After the test: sheets of the heads that the model got wrong, to describe them in words.

The sheets stay outside the repo. First come the lowered heads that were missed, then the heads
that were called "down" and are not.
"""

import json

import numpy as np
from PIL import Image, ImageDraw

from lib.cutout import cut_out
from lib.settings import MARKS, PICTURES, SHEETS

SIDE, LINE, ACROSS = 150, 14, 10


def main():
    plan = json.loads((MARKS / "test-plan.json").read_text())["heads"]
    answers = json.loads((MARKS / "test-answers.json").read_text())
    mark, after = np.array(answers["mark"]), np.array(answers["after"])
    groups = {
        "missed": np.flatnonzero((mark == "down") & (after != "down")),
        "false": np.flatnonzero((mark != "down") & (mark != "unsure") & (after == "down")),
    }
    for name, rows in groups.items():
        high = max(1, -(-len(rows) // ACROSS))
        paper = Image.new("RGB", (ACROSS * SIDE, high * (SIDE + LINE)), "white")
        draw = ImageDraw.Draw(paper)
        for place, i in enumerate(rows):
            x, y = place % ACROSS * SIDE, place // ACROSS * (SIDE + LINE)
            path = PICTURES / "images" / plan[i]["picture"]
            picture = np.asarray(Image.open(path).convert("RGB"))
            head = Image.fromarray(cut_out(picture, np.array(plan[i]["head"])))
            paper.paste(head.resize((SIDE - 4, SIDE), Image.Resampling.BICUBIC), (x, y + LINE))
            text = f"{mark[i]} {answers['score'][i]:.2f} v{plan[i]['video']}"
            draw.text((x + 2, y + 1), text, fill="black")
        paper.save(SHEETS / f"mistakes-{name}.jpg", quality=92)
        print(name, len(rows))


if __name__ == "__main__":
    main()
