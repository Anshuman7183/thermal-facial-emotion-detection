"""Step 8. Writes the chosen model as ONNX, and compares the full, FP16 and INT8 files.

    uv run python 8_export.py small-1

The scores are for the validation videos. The files are also tried in a browser: see
apps/web/scripts/try-model.ts.
"""

import json
import sys
import time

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

from lib.dataset import training, validation
from lib.model import LookingDown
from lib.scoring import auc, down_scores, matching_threshold
from lib.settings import RUNS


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


def main():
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

    squares, is_down, _ = validation()
    x = to_input(squares)
    with torch.inference_mode():
        wanted = model(torch.from_numpy(x)).numpy()
    threshold = matching_threshold(wanted, is_down)
    print("threshold", round(threshold, 4), "heads", len(x))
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
