"""Reads the numbers of a network that learned emotions from normal photos, and nothing else.

A .pt file can run code when it is opened. So only the few classes that hold numbers are allowed,
and every other class becomes an empty shell.
"""

import collections
import hashlib
import pickle
from collections.abc import Callable
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import numpy as np
import timm
import torch
from torch import nn
from torch.nn import functional as F

from lib.dataset import DATA, EMOTIONS
from lib.model import Changes, Reader, change

FILE = DATA.parent / "enet-download" / "enet_b0_8_best_afew.pt"
SHA256 = "47c1423f3e6f50e3750bf7b0eda7db947c9ce0c2637e1766bf2187eddc652b17"
ALLOWED = {
    ("torch._utils", "_rebuild_tensor_v2"): torch._utils._rebuild_tensor_v2,
    ("torch._utils", "_rebuild_parameter"): torch._utils._rebuild_parameter,
    ("collections", "OrderedDict"): collections.OrderedDict,
    ("torch", "FloatStorage"): torch.FloatStorage,
    ("torch", "LongStorage"): torch.LongStorage,
}


class Shell:
    """Stands in for every other class. It keeps what it is given, and does nothing."""

    def __init__(self, *_: Any) -> None:
        pass

    def __setstate__(self, state: Any) -> None:
        if isinstance(state, dict):
            self.__dict__.update(state)


class NumbersOnly(pickle.Unpickler):
    def find_class(self, module: str, name: str) -> Any:
        return ALLOWED.get((module, name), Shell)


def collect(shell: Any, before: str = "") -> dict[str, torch.Tensor]:
    """Walks through the layers, and gives each block of numbers its full name."""
    found = {}
    for kind in ("_parameters", "_buffers"):
        for name, numbers in shell.__dict__.get(kind, {}).items():
            if numbers is not None:
                found[before + name] = numbers.detach()
    for name, part in shell.__dict__.get("_modules", {}).items():
        found |= collect(part, f"{before}{name}.")
    return found


def read_numbers(file: Path = FILE, sha256: str = SHA256) -> dict[str, torch.Tensor]:
    if hashlib.sha256(file.read_bytes()).hexdigest() != sha256:
        raise ValueError(f"{file.name} is not the file that we expect")
    # torch.load finds the class "Unpickler" in the module that it is given.
    reader = SimpleNamespace(__name__="numbers_only", Unpickler=NumbersOnly, load=None)
    return collect(torch.load(file, map_location="cpu", pickle_module=reader, weights_only=False))


def photo_network(classes: int, drop: float = 0.0) -> nn.Module:
    """EfficientNet-B0 with the numbers of the file, and a new last layer, except for 8 classes."""
    net = timm.create_model(
        "tf_efficientnet_b0", pretrained=False, num_classes=classes, drop_rate=drop
    )
    numbers = read_numbers()
    names = [n for n in numbers if n.startswith("classifier.0.")]
    last = {n.removeprefix("classifier.0."): numbers.pop(n) for n in names}
    missing, unknown = net.load_state_dict(numbers, strict=False)
    if set(missing) != {"classifier.weight", "classifier.bias"} or unknown:
        raise ValueError(f"The numbers don't fit: {missing} {unknown}")
    if classes == 8:
        net.classifier.load_state_dict(last)
    return net.eval()


# The recipe. It was written down before the full run, and does not change after a score is known.
SIDE = 192
COPIES = 8
CHANGES = Changes(degrees=15, shift=0.08, zoom=0.18, brightness=0.35)
EPOCHS = 8
BATCH = 32
RATE_OLD, RATE_NEW = 3e-4, 2e-3
FROZEN = 5  # blocks[0] to blocks[4]


class PhotoReader(Reader):
    """Takes the same grey pictures of 160 by 160 as the first model, from 0 to 255."""

    def front(self, x: torch.Tensor) -> torch.Tensor:
        """The part that is never trained here."""
        x = F.interpolate(self.even(x), (SIDE, SIDE), mode="bilinear", align_corners=False)
        x = self.net.bn1(self.net.conv_stem(x.repeat(1, 3, 1, 1)))
        return self.net.blocks[:FROZEN](x)

    def layer(self, x: torch.Tensor) -> torch.Tensor:
        return self.net.bn2(self.net.conv_head(self.net.blocks[FROZEN:](x)))

    def back(self, x: torch.Tensor) -> torch.Tensor:
        return self.net.forward_head(self.layer(x))

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.back(self.front(x))


def make_photo_reader(classes: int = len(EMOTIONS)) -> PhotoReader:
    return PhotoReader(photo_network(classes, drop=0.3))


@torch.no_grad()
def save_fronts(x: np.ndarray, file: Path) -> None:
    """Runs the frozen part once: place 0 is the plain picture, 1 to 8 are changed copies."""
    model = make_photo_reader().eval().to(memory_format=torch.channels_last)
    chance = torch.Generator().manual_seed(0)
    half_done = file.with_suffix(".part")
    out = np.lib.format.open_memmap(
        half_done, "w+", np.float16, (len(x), COPIES + 1, 112, SIDE // 16, SIDE // 16)
    )
    for copy in range(COPIES + 1):
        for i in range(0, len(x), 64):
            batch = torch.from_numpy(x[i : i + 64])[:, None].float()
            if copy:
                batch = change(batch, CHANGES, chance)
            out[i : i + 64, copy] = model.front(batch).numpy()
    out.flush()
    del out
    half_done.replace(file)


def train_photos(
    fronts: np.ndarray,
    use: np.ndarray,
    y: np.ndarray,
    seed: int = 0,
    classes: int = len(EMOTIONS),
    draw: Callable[[int], np.ndarray] | None = None,
) -> PhotoReader:
    """Retrains the last blocks. `use` holds the places of the pictures to learn from.

    `draw` gives the places for the batches of one epoch. Without it, each picture comes once.
    """
    torch.manual_seed(seed)
    chance = torch.Generator().manual_seed(seed)
    model = make_photo_reader(classes).to(memory_format=torch.channels_last)
    net = model.net
    model.requires_grad_(False)
    retrained = nn.ModuleList([net.blocks[FROZEN:], net.conv_head, net.bn2, net.classifier])
    retrained.requires_grad_(True)
    old = [p for part in retrained[:3] for p in part.parameters()]
    decide = torch.optim.AdamW(
        [{"params": old}, {"params": net.classifier.parameters()}], lr=RATE_OLD, weight_decay=0.05
    )
    steps = len(use) // BATCH
    plan = torch.optim.lr_scheduler.OneCycleLR(
        decide, [RATE_OLD, RATE_NEW], total_steps=EPOCHS * steps, pct_start=0.15
    )
    model.eval()
    retrained.train()
    net.training = True  # Only this switches on the dropout before the last layer.
    answers = torch.from_numpy(y)
    for _ in range(EPOCHS):
        if draw:
            order = draw(steps * BATCH)
        else:
            order = use[torch.randperm(len(use), generator=chance).numpy()]
        for step in range(steps):
            at = order[step * BATCH : (step + 1) * BATCH]
            copy = torch.randint(1, COPIES + 1, (BATCH,), generator=chance).numpy()
            batch = torch.from_numpy(fronts[at, copy]).float()
            loss = F.cross_entropy(model.back(batch), answers[at], label_smoothing=0.1)
            decide.zero_grad()
            loss.backward()
            decide.step()
            plan.step()
    return model.eval()


def read_fronts(
    model: PhotoReader, fronts: np.ndarray, at: np.ndarray, y: np.ndarray
) -> tuple[np.ndarray, np.ndarray]:
    """The scores of the plain pictures, and the Grad-CAM map for the real emotion."""
    scores, maps = [], []
    for i in range(0, len(at), 64):
        some = at[i : i + 64]
        layer = model.layer(torch.from_numpy(fronts[some, 0]).float())
        layer.retain_grad()
        out = model.net.forward_head(layer)
        out.gather(1, torch.from_numpy(y[some])[:, None]).sum().backward()
        heat = F.relu((layer.grad.mean((2, 3), keepdim=True) * layer).sum(1)).detach()
        maps.append(heat / heat.sum((1, 2), keepdim=True).clamp(min=1e-9))
        scores.append(out.detach().softmax(1))
    return torch.cat(scores).numpy(), torch.cat(maps).numpy()
