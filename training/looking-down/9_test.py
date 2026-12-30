"""Step 9. The test: compares the frozen model and the page with the marks made by hand.

    uv run python 9_test.py

It runs once, after the model, its threshold and this script are in a pushed commit. It writes
the tables for docs/RESULTS.md, and keeps the answers for single heads outside the repo.
"""

import json
import subprocess
import sys
from datetime import date
from pathlib import Path

import numpy as np
import onnxruntime as ort
from PIL import Image

from lib.cutout import cut_out
from lib.heads import LEFT, RIGHT, counted_heads, group_of, overlap
from lib.scoring import (
    agreement,
    auc,
    down_scores,
    heads_found,
    passes_rule,
    range_over_videos,
)
from lib.settings import HEADS, MARKS, PICTURES

HERE = Path(__file__).parent
MODEL = HERE / "model"
NAMES = {"front": "Facing the front", "down": "Looking down", "away": "Turned away"}
NAMES["unsure"] = "Can't tell"
KEYS = {"f": "front", "d": "down", "a": "away", "c": "unsure"}
WIDTHS = ((18, 30), (30, 60), (60, 10_000))


def percent(value: float) -> str:
    return "-" if np.isnan(value) else f"{100 * value:.0f}%"


def table(head: list[str], rows: list[list]) -> str:
    lines = [head, ["---"] * len(head), *rows]
    return "\n".join("| " + " | ".join(str(cell) for cell in line) + " |" for line in lines)


def page_answers(heads: list[dict], threshold: float, name: str):
    """What the page says today, how likely the new model finds "down", and the head's width."""
    saved = np.load(HEADS)
    pictures, boxes = saved["pictures"].tolist(), saved["boxes"]
    steps = json.loads((HERE / "board_steps.json").read_text())
    board = {file: int(step) for step, files in steps.items() for file in files}
    session = ort.InferenceSession(MODEL / name)
    before, score, width = [], [], []
    for entry in heads:
        head = np.array(entry["head"])
        here = boxes[boxes[:, 0] == pictures.index(entry["picture"])][:, 1:]
        before.append(group_of(head, here, board[entry["picture"].split("/")[1]]))
        picture = np.asarray(Image.open(PICTURES / "images" / entry["picture"]).convert("RGB"))
        square = cut_out(picture, head).astype(np.float32).transpose(2, 0, 1)[None] / 255
        score.append(float(session.run(None, {"heads": square})[0][0]))
        width.append((head[RIGHT] - head[LEFT]) * picture.shape[1])
    after = ["down" if s >= threshold else b for s, b in zip(score, before, strict=True)]
    return np.array(before), np.array(after), np.array(score), np.array(width)


def main(folder: Path = MARKS):
    frozen = subprocess.run(
        ["git", "status", "--porcelain", "."], cwd=HERE, capture_output=True, text=True, check=True
    )
    if folder == MARKS and frozen.stdout:
        sys.exit("Commit everything first: the test must run on a frozen model and script.")
    if (folder / "test-answers.json").exists():
        sys.exit("The test already ran. Its answers are in test-answers.json.")
    commit = subprocess.run(
        ["git", "rev-parse", "--short", "HEAD"], cwd=HERE, capture_output=True, text=True
    ).stdout.strip()

    plan = json.loads((MARKS / "test-plan.json").read_text())
    marks = json.loads((folder / "test-marks.json").read_text())
    model = json.loads((MODEL / "looking-down.json").read_text())
    order = plan["order"]
    if len(marks["heads"]) != len(order) or not all(marks["heads"]):
        sys.exit("Some heads have no mark yet.")
    if len(marks["rooms"]) != len(plan["rooms"]) or not all(r["finished"] for r in marks["rooms"]):
        sys.exit("Some whole pictures are not finished yet.")

    # The first mark of each head counts. The second one only shows how steady the marks are.
    first, second = {}, {}
    for i, key in zip(order, marks["heads"], strict=True):
        (second if i in first else first)[i] = key
    mark = np.array([KEYS[first[i]] for i in range(len(plan["heads"]))])
    video = np.array([head["video"] for head in plan["heads"]])
    before, after, score, width = page_answers(plan["heads"], model["threshold"], model["file"])

    told = mark != "unsure"
    is_down, said_down = mark[told] == "down", after[told] == "down"
    result = down_scores(said_down, is_down)

    def part(name):
        def value(i):
            return down_scores(said_down[i], is_down[i])[name]

        low, high = range_over_videos(value, video[told])
        return f"{percent(low)} to {percent(high)}"

    text = [
        f"Test of {date.today():%d %B %Y}, with the code and the model of commit `{commit}`.",
        f"{len(mark)} heads from {len(set(video))} videos. {(~told).sum()} could not be told, so "
        f"the numbers below are for {told.sum()} heads. The heads were found with Large class.",
        "\n### Looking down\n",
        table(
            ["", "Result", "95% range"],
            [
                ["Right answers", percent(result["right"]), part("right")],
                ["Always giving the most common answer", percent(result["always_guess"]), "-"],
                ["Lowered heads that are found", percent(result["found"]), part("found")],
                ['"Down" answers that are right', percent(result["correct"]), part("correct")],
            ],
        ),
        f"\nMarked down: {result['marked_down']}. Called down: {result['said_down']}. "
        f"AUC: {auc(score[told], is_down):.2f}.",
        f"\n**The rule was {'passed' if passes_rule(result) else 'not passed'}.**",
        "\n### By video\n",
    ]

    rows, right = [], {}
    for name in sorted(set(video.tolist())):
        here = video[told] == name
        s = down_scores(said_down[here], is_down[here])
        right[name] = s["right"]
        shares = [percent(is_down[here].mean()), percent(said_down[here].mean())]
        rows.append([name, s["heads"], percent(s["right"]), percent(s["always_guess"]), *shares])
    head = ["Video", "Heads", "Right", "Always guessing", "Down by hand", "Down on the page"]
    text.append(table(head, rows))
    text.append(
        f"\nBest video: {max(right, key=right.get)}. Worst video: {min(right, key=right.get)}."
    )

    rows = []
    for low, high in WIDTHS:
        here = (width[told] >= low) & (width[told] < high)
        s = down_scores(said_down[here], is_down[here])
        name = f"{low} pixels or more" if high == WIDTHS[-1][1] else f"{low} to {high - 1} pixels"
        scores = [percent(s[k]) for k in ("right", "always_guess", "found", "correct")]
        rows.append([name, s["heads"], *scores])
    head = ["Head width", "Heads", "Right", "Always guessing", "Found", "Correct"]
    text += ["\n### By head size\n", table(head, rows)]

    for title, answers in (("before", before), ("after", after)):
        rows = [
            [
                NAMES[m],
                *[int(((mark == m) & (answers == a)).sum()) for a in NAMES],
                (mark == m).sum(),
            ]
            for m in NAMES
        ]
        same = ((mark == answers) & told).sum() / told.sum()
        text.append(f"\n### All groups on the page, {title} the new model\n")
        text.append(table(["Mark by hand", *[f"Page: {n}" for n in NAMES.values()], "Heads"], rows))
        text.append(f"\nSame group for {percent(same)} of the {told.sum()} heads that were told.")

    rows = []
    for size, name in (("small", "Small class"), ("large", "Large class"), ("room", "Large room")):
        total = np.zeros(4, int)
        for room, clicked in zip(plan["rooms"], marks["rooms"], strict=True):
            together = np.array(room["boxes"])
            boxes = counted_heads(np.array(room["found_by"][size]).reshape(-1, 6))
            partner = [int(overlap(box, together).argmax()) for box in boxes]
            wrong = set(clicked["wrong"])
            total += list(
                heads_found(partner, wrong, len(together), len(clicked["missed"])).values()
            )
        heads, found, missed, false = total.tolist()
        rows.append([name, heads, f"{found} ({percent(found / heads)})", missed, false])
    head = ["Class size", "Heads", "Found", "Missed", "False"]
    text += [f"\n### Heads found, in {len(plan['rooms'])} whole pictures\n", table(head, rows)]

    twice = agreement([first[i] for i in second], [second[i] for i in second])
    text.append("\n### The same head, marked twice\n")
    text.append(
        f"{twice['heads']} heads were shown a second time. {percent(twice['same'])} got the same "
        f'mark, and {percent(twice["same_down"])} the same answer to "down or not".'
    )

    answers = {"mark": mark, "before": before, "after": after, "score": score, "width": width}
    kept = {name: values.tolist() for name, values in answers.items()}
    (folder / "test-answers.json").write_text(json.dumps(kept))
    (folder / "test-tables.md").write_text("\n".join(text) + "\n", encoding="utf-8")
    print("\n".join(text))


if __name__ == "__main__":
    main(*[Path(folder) for folder in sys.argv[1:]])
