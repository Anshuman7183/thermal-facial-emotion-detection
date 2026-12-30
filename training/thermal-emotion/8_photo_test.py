"""Tests the network that learned emotions from photos. Usage: 8_photo_test.py main|outside|random

The same test as in 3_test.py: each part is one person that was left out, except in "random".
"""

import os
import sys
import time

import mlflow
import numpy as np
import torch

from lib.dataset import DATA
from lib.photos import read_fronts, save_fronts, train_photos

FOLDER = DATA / "fronts"  # Large, and only for this test. Delete it afterwards.


def fronts_of(source: str) -> np.ndarray:
    """The answers of the frozen part. Made once, and then read from the disk."""
    file = FOLDER / f"{source}.npy"
    if not file.exists():
        FOLDER.mkdir(exist_ok=True)
        save_fronts(np.load(DATA / "prepared.npz")[source], file)
    return np.load(file, mmap_mode="r")


def main() -> None:
    name = sys.argv[1]
    source = {"main": "head", "outside": "outside", "random": "head"}[name]
    only_one = "--time" in sys.argv
    torch.set_num_threads(int(os.environ.get("THREADS", "6")))
    data = np.load(DATA / "prepared.npz")
    y, part = data["emotion"], data["person"]
    if name == "random":
        part = np.random.default_rng(0).permutation(len(y)) % 10 + 1
    start = time.time()
    fronts = fronts_of(source)
    print(f"frozen part {time.time() - start:.0f} s", flush=True)

    mlflow.set_tracking_uri(f"sqlite:///{(DATA / 'mlflow.db').as_posix()}")
    mlflow.set_experiment("thermal-emotion")
    answers = np.zeros((len(y), 5), np.float32)
    maps = np.zeros((len(y), 6, 6), np.float32)
    with mlflow.start_run(run_name=f"photos-{name}"):
        mlflow.log_params({"sees": source, "network": "photos", "only_one": only_one})
        for fold in range(1, 11):
            start = time.time()
            test = np.flatnonzero(part == fold)
            model = train_photos(fronts, np.flatnonzero(part != fold), y)
            answers[test], maps[test] = read_fronts(model, fronts, test, y)
            # No score here, so nobody can change the plan halfway.
            print(name, fold, f"{time.time() - start:.0f} s", flush=True)
            if only_one:
                return
            right = answers[test].argmax(1) == y[test]
            mlflow.log_metric("accuracy", float(right.mean()), step=fold)
    np.save(DATA / "answers" / f"photos-{name}.npy", answers)
    if name == "main":
        np.save(DATA / "answers" / "photos-maps.npy", maps)


if __name__ == "__main__":
    main()
