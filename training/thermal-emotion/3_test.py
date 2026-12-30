"""Trains and tests one experiment, 10 times. Usage: 3_test.py main|strip|outside|random|zero

In every experiment except "random", each part of the test is one person that was left out.
"""

import os
import sys
import time

import mlflow
import numpy as np
import torch

from lib.dataset import DATA
from lib.model import Changes, heat_maps, scores, train

# What the model sees, and which network it is.
EXPERIMENTS = {
    "main": ("head", "small"),
    "strip": ("strip", "small"),
    "outside": ("outside", "small"),
    "random": ("head", "small"),
    "zero": ("head", "zero"),
}


def main() -> None:
    name = sys.argv[1]
    only_one = "--time" in sys.argv
    torch.set_num_threads(int(os.environ.get("THREADS", "6")))
    data = np.load(DATA / "prepared.npz")
    source, network = EXPERIMENTS[name]
    x, y, person = data[source], data["emotion"], data["person"]
    part = person
    if name == "random":
        part = np.random.default_rng(0).permutation(len(y)) % 10 + 1
    # Mirrored text is not text, so the printed strip is not flipped.
    how = Changes(flip=name != "strip")

    mlflow.set_tracking_uri(f"sqlite:///{(DATA / 'mlflow.db').as_posix()}")
    mlflow.set_experiment("thermal-emotion")
    answers = np.zeros((len(y), 5), np.float32)
    maps = []
    with mlflow.start_run(run_name=name):
        mlflow.log_params({"sees": source, "network": network, "only_one": only_one})
        for fold in range(1, 11):
            start = time.time()
            test = part == fold
            model = train(network, x[~test], y[~test], how)
            answers[test] = scores(model, x[test])
            seconds = time.time() - start
            # No score here, so nobody can change the plan halfway.
            print(name, fold, f"{seconds:.0f} s", flush=True)
            if only_one:
                return
            if name == "main":
                maps.append((np.flatnonzero(test), heat_maps(model, x[test], y[test])))
            mlflow.log_metric(
                "accuracy", float((answers[test].argmax(1) == y[test]).mean()), step=fold
            )
    (DATA / "answers").mkdir(exist_ok=True)
    np.save(DATA / "answers" / f"{name}.npy", answers)
    if maps:
        order = np.concatenate([i for i, _ in maps]).argsort()
        np.save(DATA / "answers" / "maps.npy", np.concatenate([m for _, m in maps])[order])


if __name__ == "__main__":
    main()
