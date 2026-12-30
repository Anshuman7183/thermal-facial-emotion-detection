"""Step 6. Gives every training head a score from a model that never saw its video.

uv run python 6_other_videos.py first-model.npy    (chooses the unsure heads to mark)
uv run python 6_other_videos.py checked.npy        (checks the unmarked heads)
"""

import sys
import time
from multiprocessing import Pool

import numpy as np

from lib.dataset import training
from lib.settings import CUTS

FOLDS = 4
SAME_ROOM = {12: 11}  # Videos 11 and 12 show one room.


def folds(videos: np.ndarray) -> np.ndarray:
    """Four groups of whole videos, about the same size. -1 stands for "no video number"."""
    room = np.array([SAME_ROOM.get(video, video) for video in videos.tolist()])
    names, counts = np.unique(room, return_counts=True)
    size, group = [0] * FOLDS, {}
    for i in np.argsort(-counts):
        smallest = int(np.argmin(size))
        group[int(names[i])] = smallest
        size[smallest] += counts[i]
    return np.array([group[video] for video in room.tolist()])


def one_fold(fold: int) -> np.ndarray:
    import torch

    from lib.model import answer, train

    torch.set_num_threads(3)
    squares, is_down, weight, _, table = training()
    held_out = folds(table["video"]) == fold
    model = train(squares, is_down, np.where(held_out, 0, weight), seed=fold, rounds=5)
    torch.set_num_threads(3)
    return answer(model, squares[held_out])


def main():
    start = time.time()
    table = np.load(CUTS / "training-table.npy")
    fold = folds(table["video"])
    score = np.zeros(len(table))
    with Pool(FOLDS) as pool:
        for i, part in enumerate(pool.imap(one_fold, range(FOLDS))):
            score[fold == i] = part
    np.save(CUTS / sys.argv[1], score)
    print("Scored", len(score), "heads in", round(time.time() - start), "s")
    for mark, name in ((1, "bow"), (0, "turned"), (-1, "unmarked")):
        s = score[table["mark"] == mark]
        print(name, len(s), "below 0.15:", round((s < 0.15).mean(), 2), end=" ")
        print("above 0.85:", round((s > 0.85).mean(), 2))


if __name__ == "__main__":
    main()
