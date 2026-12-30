"""Checks that our copy of the photo network gives the same answers as the maker's ONNX file."""

import numpy as np
import onnxruntime
import torch

from lib.photos import FILE, photo_network, read_numbers

numbers = read_numbers()
print(len(numbers), "blocks of numbers;", [n for n in numbers if "classif" in n])
session = onnxruntime.InferenceSession(
    FILE.with_suffix(".onnx"), providers=["CPUExecutionProvider"]
)
entry = session.get_inputs()[0]
print(entry.name, entry.shape)
size = entry.shape[2] if isinstance(entry.shape[2], int) else 224
pictures = np.random.default_rng(0).normal(size=(8, 3, size, size)).astype(np.float32)
theirs = np.concatenate([session.run(None, {entry.name: p[None]})[0] for p in pictures])
with torch.no_grad():
    ours = photo_network(8)(torch.from_numpy(pictures)).numpy()
print("largest difference:", np.abs(ours - theirs).max(), "of answers up to", np.abs(theirs).max())
