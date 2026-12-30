"""Step 8. Writes the chosen model as ONNX, and compares the full, FP16 and INT8 files.

    uv run python 8_export.py small-1          (makes the three kinds of file)
    uv run python 8_export.py small-1 full     (keeps one of them in the folder "model")

The scores are for the validation videos. The files are also tried in a browser: see
apps/web/scripts/try-model.ts.
"""

import hashlib
import json
import sys
import time
import warnings
from pathlib import Path

import numpy as np
import onnx
import onnxruntime as ort
import torch
from onnxconverter_common import float16
from onnxruntime.quantization import (
    CalibrationDataReader,
    QuantFormat,
    QuantType,
    quantize_dynamic,
    quantize_static,
)
from onnxruntime.quantization.shape_inference import quant_pre_process
from PIL import Image

from lib.cutout import cut_out
from lib.dataset import training, validation
from lib.heads import counted_heads, find_boxes
from lib.model import LookingDown
from lib.scoring import auc, down_scores, matching_threshold
from lib.settings import HEAD_MODEL, REPO, RUNS

NASA = REPO / "apps/web/e2e/pictures/nasa-sts125-crew.jpg"


class Examples(CalibrationDataReader):
    """Training heads that show the INT8 maker how large the numbers get."""

    def __init__(self, count: int = 256):
        squares, _, weight, _, _ = training("checked.npy")
        rows = np.random.default_rng(0).choice(len(weight), count, p=weight / weight.sum())
        self.batches = iter([squares[rows[i : i + 32]] for i in range(0, count, 32)])

    def get_next(self):
        batch = next(self.batches, None)
        return None if batch is None else {"heads": to_input(batch)}


def to_input(squares) -> np.ndarray:
    return np.asarray(squares).transpose(0, 3, 1, 2).astype(np.float32) / 255


def save_for_browser(model, out):
    """40 heads from a free NASA picture, and the right answers. The browser must give the same."""
    picture = np.asarray(Image.open(NASA).convert("RGB"))
    heads = counted_heads(find_boxes(picture, "small", ort.InferenceSession(HEAD_MODEL)))
    squares = np.stack([cut_out(picture, heads[i % len(heads)]) for i in range(40)])
    squares[20:] = squares[20:] // 2  # The second half is darker, so not all answers are the same.
    x = squares.transpose(0, 3, 1, 2)
    (out / "try.bin").write_bytes(x.tobytes())
    with torch.inference_mode():
        answers = model(torch.from_numpy(x.astype(np.float32) / 255)).tolist()
    (out / "try.json").write_text(json.dumps(answers))


def keep(run: str, kind: str):
    """Puts the chosen file in the repo, with its hash in the name, its threshold and answers."""
    content = (RUNS / "onnx" / f"{kind}.onnx").read_bytes()
    sha256 = hashlib.sha256(content).hexdigest()
    name = f"looking-down-{sha256[:8]}.onnx"
    folder = Path(__file__).with_name("model")
    folder.mkdir(exist_ok=True)
    for old in folder.glob("looking-down-*.onnx"):
        old.unlink()
    (folder / name).write_bytes(content)

    session = ort.InferenceSession(content)
    squares, is_down, _ = validation()
    score = session.run(None, {"heads": to_input(squares)})[0]
    about = {
        "file": name,
        "bytes": len(content),
        "sha256": sha256,
        "run": run,
        "threshold": round(matching_threshold(score, is_down), 4),
    }
    (folder / "looking-down.json").write_text(json.dumps(about, indent=2) + "\n")

    # The browser test must get these same answers. The heads are the astronauts on NASA's
    # portrait, and a few boxes that are very large, very small or at the edge.
    picture = np.asarray(Image.open(NASA).convert("RGB"))
    heads = counted_heads(find_boxes(picture, "small", ort.InferenceSession(HEAD_MODEL)))[:, :4]
    odd = [[0, 0, 0.08, 0.1], [0.2, 0.1, 0.8, 0.9], [0.5, 0.5, 0.515, 0.53], [0.95, 0.9, 1, 1]]
    heads = np.vstack([heads, odd]).round(6)
    squares = np.stack([cut_out(picture, head) for head in heads])
    answers = session.run(None, {"heads": to_input(squares)})[0]
    nasa = {"heads": heads.tolist(), "down": answers.round(5).tolist()}
    (folder / "nasa-answers.json").write_text(json.dumps(nasa) + "\n")
    print(about)


def main():
    if len(sys.argv) > 2:
        return keep(sys.argv[1], sys.argv[2])
    out = RUNS / "onnx"
    out.mkdir(exist_ok=True)
    model = LookingDown()
    model.load_state_dict(torch.load(RUNS / f"{sys.argv[1]}.pt"))
    model.eval()

    full = out / "full.onnx"
    heads = torch.export.Dim("count", min=1, max=512)
    torch.onnx.export(
        model,
        (torch.rand(4, 3, 128, 128),),
        full,
        input_names=["heads"],
        output_names=["down"],
        dynamic_shapes=({0: heads},),
        dynamo=True,
        external_data=False,
    )
    # Weights that are almost zero become a little larger. The scores below show what that does.
    warnings.filterwarnings("ignore", message="the float32 number")
    onnx.save(
        float16.convert_float_to_float16(onnx.load(full), keep_io_types=True), out / "fp16.onnx"
    )
    ready = out / "ready.onnx"
    quant_pre_process(full, ready)
    quantize_dynamic(ready, out / "int8-dynamic.onnx", weight_type=QuantType.QUInt8)
    quantize_static(
        ready,
        out / "int8-static.onnx",
        Examples(),
        quant_format=QuantFormat.QDQ,
        per_channel=True,
        reduce_range=True,
        activation_type=QuantType.QUInt8,
        weight_type=QuantType.QInt8,
    )

    ready.unlink()

    squares, is_down, _ = validation()
    x = to_input(squares)
    with torch.inference_mode():
        wanted = model(torch.from_numpy(x)).numpy()
    threshold = matching_threshold(wanted, is_down)
    print("threshold", round(threshold, 4), "heads", len(x))
    save_for_browser(model, out)
    options = ort.SessionOptions()
    options.intra_op_num_threads = 4
    for name in ("full", "fp16", "int8-dynamic", "int8-static"):
        file = out / f"{name}.onnx"
        session = ort.InferenceSession(file, options)
        score = np.concatenate(
            [session.run(None, {"heads": x[i : i + 40]})[0] for i in range(0, len(x), 40)]
        )
        times = []
        for _ in range(12):
            start = time.perf_counter()
            session.run(None, {"heads": x[:40]})
            times.append(time.perf_counter() - start)
        numbers = {
            "file": name,
            "MB": round(file.stat().st_size / 1e6, 2),
            "ms for 40 heads": round(1000 * float(np.median(times))),
            "auc": round(auc(score, is_down), 3),
            "right": round(down_scores(score >= threshold, is_down)["right"], 3),
            "largest difference": round(float(np.abs(score - wanted).max()), 4),
        }
        print(json.dumps(numbers))


if __name__ == "__main__":
    main()
