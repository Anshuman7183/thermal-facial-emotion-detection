"""Step 12. Counts the main numbers of the test again and writes them for the site and the README.

It reads the answers that 9_test.py kept outside the repo, and does not run a model.
"""

import json
from pathlib import Path

import numpy as np

from lib.scoring import down_scores, range_over_videos
from lib.settings import MARKS

HERE = Path(__file__).parent
answers = {k: np.array(v) for k, v in json.loads((MARKS / "test-answers.json").read_text()).items()}
video = np.array(
    [head["video"] for head in json.loads((MARKS / "test-plan.json").read_text())["heads"]]
)
mark, page = answers["mark"], answers["before"]
told = mark != "unsure"
is_down, said_down = mark[told] == "down", answers["after"][told] == "down"
scores = down_scores(said_down, is_down)
low, high = range_over_videos(lambda i: down_scores(said_down[i], is_down[i])["right"], video[told])
result = {
    "about": "From 12_results.py. The test itself is 9_test.py. See docs/RESULTS.md.",
    "heads": int(told.sum()),
    "videos": len(set(video.tolist())),
    "class_view": {
        "front_counted_as_front": round(float((page[mark == "front"] == "front").mean()), 4),
        "turned_counted_as_turned": round(float((page[mark == "away"] == "away").mean()), 4),
    },
    "looking_down": {
        "right": round(float(scores["right"]), 4),
        "range": [round(float(low), 4), round(float(high), 4)],
        "guess": round(float(scores["always_guess"]), 4),
        "found": round(float(scores["found"]), 4),
        "found_needed": 0.65,
        "correct": round(float(scores["correct"]), 4),
    },
}
text = json.dumps(result, indent=2) + "\n"
(HERE / "model" / "test-results.json").write_text(text, newline="\n")
(HERE.parents[1] / "apps/web/src/engine/hand-check.json").write_text(text, newline="\n")
print(text)
