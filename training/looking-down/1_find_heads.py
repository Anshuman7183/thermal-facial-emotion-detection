"""Step 1. Checks and unpacks the dataset, then finds the heads with the site's own head model."""

import hashlib
import sys
import time
import zipfile
from multiprocessing import Pool

import numpy as np
import onnxruntime as ort
from PIL import Image

from lib.heads import find_boxes
from lib.settings import DATA, HEAD_MODEL, HEADS, PICTURES, ZIP, ZIP_BYTES, ZIP_SHA256
from lib.split import side_of

PROCESSES, THREADS = 4, 3  # The fastest of four mixes that we tried on a laptop with 14 cores.


def start_process():
    global session
    options = ort.SessionOptions()
    options.intra_op_num_threads = THREADS
    session = ort.InferenceSession(HEAD_MODEL, options)


def boxes_in(file):
    return find_boxes(np.asarray(Image.open(file).convert("RGB")), "large", session)


def save(files, tables):
    names = [f"{file.parent.name}/{file.name}" for file in files[: len(tables)]]
    rows = [np.column_stack([np.full(len(t), i), t]) for i, t in enumerate(tables)]
    # Written under another name first, so another script never reads half a file.
    new = HEADS.with_name("heads-new.npz")
    np.savez(new, pictures=names, boxes=np.vstack(rows))
    new.replace(HEADS)


def main():
    if ZIP.stat().st_size != ZIP_BYTES:
        sys.exit("The dataset file has another size. Stop.")
    if hashlib.sha256(ZIP.read_bytes()).hexdigest() != ZIP_SHA256:
        sys.exit("The dataset file has another SHA-256. Stop.")
    if not PICTURES.exists():
        zipfile.ZipFile(ZIP).extractall(DATA / "dataset")

    files = [f for f in PICTURES.glob("images/*/*.jpg") if side_of(f.name) != "left out"]
    # The test pictures first, because the marking page needs them.
    files.sort(key=lambda f: (side_of(f.name) != "test", f.name))

    tables, start = [], time.time()
    with Pool(PROCESSES, start_process) as pool:
        for table in pool.imap(boxes_in, files, chunksize=4):
            tables.append(table)
            if len(tables) % 200 == 0 or len(tables) == len(files):
                save(files, tables)
                print(f"{len(tables)} of {len(files)}, {time.time() - start:.0f} s", flush=True)


if __name__ == "__main__":
    main()
