"""Tests the network that learned emotions from photos. Usage: 8_photo_test.py [main outside random]

The same test as in 3_test.py: each part is one person that was left out, except in "random".
The 10 parts don't depend on each other, so four run at the same time. A finished part is kept,
so the test can go on after a stop.
"""

import sys
import time
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import torch

from lib.dataset import DATA
from lib.photos import read_fronts, save_fronts, train_photos

FOLDER = DATA / "fronts"  # Large, and only for this test. Delete it afterwards.
SOURCES = {"main": "head", "outside": "outside", "random": "head"}
PROCESSES, THREADS = 4, 3


def make_fronts(source: str) -> None:
    """Saves the answers of the frozen part, once."""
    file = FOLDER / f"{source}.npy"
    if not file.exists():
        torch.set_num_threads(PROCESSES * THREADS // 2)
        FOLDER.mkdir(exist_ok=True)
        save_fronts(np.load(DATA / "prepared.npz")[source], file)


def test_part(name: str, number: int) -> None:
    file = FOLDER / f"part-{name}-{number}.npz"
    if file.exists():
        return
    torch.set_num_threads(THREADS)
    start = time.time()
    data = np.load(DATA / "prepared.npz")
    y, part = data["emotion"], data["person"]
    if name == "random":
        part = np.random.default_rng(0).permutation(len(y)) % 10 + 1
    fronts = np.load(FOLDER / f"{SOURCES[name]}.npy", mmap_mode="r")
    test = np.flatnonzero(part == number)
    model = train_photos(fronts, np.flatnonzero(part != number), y)
    scores, maps = read_fronts(model, fronts, test, y)
    np.savez(file, test=test, scores=scores, maps=maps)
    # No score here, so nobody can change the plan halfway.
    print(name, number, f"{time.time() - start:.0f} s", flush=True)


def join(name: str) -> None:
    """Puts the 10 parts together, and logs the run."""
    import mlflow

    y = np.load(DATA / "prepared.npz")["emotion"]
    answers = np.zeros((len(y), 5), np.float32)
    maps = np.zeros((len(y), 6, 6), np.float32)
    mlflow.set_tracking_uri(f"sqlite:///{(DATA / 'mlflow.db').as_posix()}")
    mlflow.set_experiment("thermal-emotion")
    with mlflow.start_run(run_name=f"photos-{name}"):
        mlflow.log_params({"sees": SOURCES[name], "network": "photos"})
        for number in range(1, 11):
            part = np.load(FOLDER / f"part-{name}-{number}.npz")
            answers[part["test"]], maps[part["test"]] = part["scores"], part["maps"]
            right = part["scores"].argmax(1) == y[part["test"]]
            mlflow.log_metric("accuracy", float(right.mean()), step=number)
    if not np.allclose(answers.sum(1), 1, atol=1e-4):
        raise ValueError("Some pictures have no answer")
    np.save(DATA / "answers" / f"photos-{name}.npy", answers)
    if name == "main":
        np.save(DATA / "answers" / "photos-maps.npy", maps)


if __name__ == "__main__":
    names = sys.argv[1:] or list(SOURCES)
    with ProcessPoolExecutor(2) as pool:
        list(pool.map(make_fronts, sorted({SOURCES[n] for n in names})))
    with ProcessPoolExecutor(PROCESSES) as pool:
        waiting = [pool.submit(test_part, n, number) for n in names for number in range(1, 11)]
        for one in waiting:
            one.result()
    for name in names:
        join(name)
    print("done", flush=True)
