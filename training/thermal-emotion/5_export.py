"""Trains the final model on all people, and keeps the smaller ONNX file that is still right.

Usage: 5_export.py [three]. With `three` it is the model with three emotions, otherwise the one
with five.
"""

import hashlib
import json
import sys
from pathlib import Path

import numpy as np
import onnx
import onnxruntime
import torch
from onnxconverter_common import float16
from torch import nn

from lib.dataset import DATA
from lib.model import scores
from lib.photos import BATCH, train_photos
from lib.prepare import SIZE
from lib.three import EMOTIONS as THREE
from lib.three import fair_draw

OUT = Path(__file__).parent / "model"


class WithScores(nn.Module):
    def __init__(self, model: nn.Module) -> None:
        super().__init__()
        self.model = model

    def forward(self, picture: torch.Tensor) -> torch.Tensor:
        return self.model(picture).softmax(1)


torch.set_num_threads(8)
is_three = "three" in sys.argv
title = "final-three" if is_three else "final-photos"
data = np.load(DATA / ("three.npz" if is_three else "prepared.npz"))
x, y = data["head"], data["emotion"]
saved = DATA / f"{title}.pt"
if saved.exists():
    model = torch.load(saved, weights_only=False)
else:
    everything = np.arange(len(y))
    fronts = np.load(DATA / ("three-fronts" if is_three else "fronts") / "head.npy", mmap_mode="r")
    if is_three:
        draw = fair_draw(everything, data["person"], data["dataset"], BATCH)
        model = train_photos(fronts, everything, y, classes=len(THREE), draw=draw)
    else:
        model = train_photos(fronts, everything, y)
    torch.save(model, saved)

full = DATA / f"{title}-fp32.onnx"
torch.onnx.export(
    WithScores(model).eval(),
    (torch.zeros(1, 1, SIZE, SIZE),),
    full,
    input_names=["picture"],
    output_names=["scores"],
    dynamo=True,
    external_data=False,
)
# The average and the contrast of a picture need more room than FP16 has, so they stay in FP32,
# with the resizing.
graph = onnx.load(full)
first_conv = next(i for i, n in enumerate(graph.graph.node) if n.op_type == "Conv")
keep = [n.name for n in graph.graph.node[:first_conv]]
half = DATA / f"{title}-fp16.onnx"
onnx.save(float16.convert_float_to_float16(graph, keep_io_types=True, node_block_list=keep), half)

test = x
torch_scores = scores(model, test)
report = {}
for name, file in (("fp32", full), ("fp16", half)):
    session = onnxruntime.InferenceSession(file, providers=["CPUExecutionProvider"])
    found = np.concatenate(
        [session.run(None, {"picture": p[None, None].astype(np.float32)})[0] for p in test]
    )
    report[name] = {
        "bytes": file.stat().st_size,
        "same_answer": float((found.argmax(1) == torch_scores.argmax(1)).mean()),
        "largest_difference": float(np.abs(found - torch_scores).max()),
    }
print(json.dumps(report, indent=1))
best = "fp16" if report["fp16"]["same_answer"] == 1 else "fp32"
content = (DATA / f"{title}-{best}.onnx").read_bytes()
digest = hashlib.sha256(content).hexdigest()
for old in OUT.glob("*.onnx"):
    old.unlink()
name = f"thermal-emotion-{digest[:8]}.onnx"
(OUT / name).write_bytes(content)
info = {"file": name, "sha256": digest, "kept": best, "pictures_compared": len(test), **report}
(OUT / "model.json").write_text(json.dumps(info, indent=1) + "\n", newline="\n")
print(name, best)
