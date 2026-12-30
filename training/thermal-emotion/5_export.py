"""Trains the final model on all 10 people, and keeps the smaller ONNX file that is still right."""

import hashlib
import json
from pathlib import Path

import numpy as np
import onnx
import onnxruntime
import torch
from onnxconverter_common import float16
from torch import nn

from lib.dataset import DATA
from lib.model import Changes, scores, train
from lib.prepare import SIZE

OUT = Path(__file__).parent / "model"


class WithScores(nn.Module):
    def __init__(self, model: nn.Module) -> None:
        super().__init__()
        self.model = model

    def forward(self, picture: torch.Tensor) -> torch.Tensor:
        return self.model(picture).softmax(1)


torch.set_num_threads(6)
data = np.load(DATA / "prepared.npz")
x, y = data["head"], data["emotion"]
saved = DATA / "final.pt"
if saved.exists():
    model = torch.load(saved, weights_only=False)
else:
    model = train("small", x, y, Changes())
    torch.save(model, saved)

full = DATA / "final-fp32.onnx"
torch.onnx.export(
    WithScores(model).eval(),
    (torch.zeros(1, 1, SIZE, SIZE),),
    full,
    input_names=["picture"],
    output_names=["scores"],
    dynamo=True,
    external_data=False,
)
# The average and the contrast of a picture need more room than FP16 has, so they stay in FP32.
graph = onnx.load(full)
first_conv = next(i for i, n in enumerate(graph.graph.node) if n.op_type == "Conv")
keep = [n.name for n in graph.graph.node[:first_conv]]
half = DATA / "final-fp16.onnx"
onnx.save(float16.convert_float_to_float16(graph, keep_io_types=True, node_block_list=keep), half)

test = x[::4]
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
good = [n for n, r in report.items() if r["same_answer"] == 1 and r["largest_difference"] < 0.02]
best = min(good, key=lambda n: report[n]["bytes"])
content = (DATA / f"final-{best}.onnx").read_bytes()
digest = hashlib.sha256(content).hexdigest()
for old in OUT.glob("*.onnx"):
    old.unlink()
name = f"thermal-emotion-{digest[:8]}.onnx"
(OUT / name).write_bytes(content)
info = {"file": name, "sha256": digest, "kept": best, "pictures_compared": len(test), **report}
(OUT / "model.json").write_text(json.dumps(info, indent=1) + "\n", newline="\n")
print(name, best)
