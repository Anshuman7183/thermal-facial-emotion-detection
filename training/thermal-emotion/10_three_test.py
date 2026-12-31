"""Tests the model with three emotions. Usage: 10_three_test.py [main check] [--time-one]

Ten parts. Each leaves out 1 Mendeley person and about 11 Tufts people. A finished part is kept,
so the test can go on after a stop. No score is shown here: 11_three_results.py counts them when
all parts are done.
"""

import sys
import time
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import torch

from lib.dataset import DATA
from lib.photos import BATCH, read_fronts, save_fronts, train_photos
from lib.three import EMOTIONS, PARTS, fair_draw, parts_of

FOLDER = DATA / "three-fronts"  # Large, and only for this test.
SOURCES = {"main": "head", "check": "outside"}
PROCESSES, THREADS = 4, 3


def make_fronts(source: str) -> None:
    file = FOLDER / f"{source}.npy"
    if not file.exists():
        torch.set_num_threads(PROCESSES * THREADS // 2)
        FOLDER.mkdir(exist_ok=True)
        save_fronts(np.load(DATA / "three.npz")[source], file)


def test_part(name: str, number: int) -> None:
    file = FOLDER / f"part-{name}-{number}.npz"
    if file.exists():
        return
    torch.set_num_threads(THREADS)
    start = time.time()
    data = np.load(DATA / "three.npz")
    y, person, dataset = data["emotion"], data["person"], data["dataset"]
    part = parts_of(person, dataset)
    use, test = np.flatnonzero(part != number), np.flatnonzero(part == number)
    if set(person[use]) & set(person[test]):
        raise ValueError("Somebody is on both sides")
    fronts = np.load(FOLDER / f"{SOURCES[name]}.npy", mmap_mode="r")
    draw = fair_draw(use, person, dataset, BATCH)
    model = train_photos(fronts, use, y, classes=len(EMOTIONS), draw=draw)
    scores, maps = read_fronts(model, fronts, test, y)
    np.savez(file, test=test, scores=scores, maps=maps)
    print(name, number, f"{time.time() - start:.0f} s", flush=True)


def join(name: str) -> None:
    count = len(np.load(DATA / "three.npz")["emotion"])
    answers = np.zeros((count, len(EMOTIONS)), np.float32)
    maps = np.zeros((count, 6, 6), np.float32)
    for number in range(1, PARTS + 1):
        part = np.load(FOLDER / f"part-{name}-{number}.npz")
        answers[part["test"]], maps[part["test"]] = part["scores"], part["maps"]
    if not np.allclose(answers.sum(1), 1, atol=1e-4):
        raise ValueError("Some pictures have no answer")
    np.save(DATA / "answers" / f"three-{name}.npy", answers)
    np.save(DATA / "answers" / f"three-{name}-maps.npy", maps)


if __name__ == "__main__":
    names = [n for n in sys.argv[1:] if n in SOURCES] or list(SOURCES)
    with ProcessPoolExecutor(2) as pool:
        list(pool.map(make_fronts, [SOURCES[n] for n in names]))
    print("frozen part done", flush=True)
    numbers = [1] if "--time-one" in sys.argv else range(1, PARTS + 1)
    with ProcessPoolExecutor(PROCESSES) as pool:
        for one in [pool.submit(test_part, n, i) for n in names for i in numbers]:
            one.result()
    if "--time-one" not in sys.argv:
        for name in names:
            join(name)
        print("done", flush=True)
