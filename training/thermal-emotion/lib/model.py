"""The networks, the random changes and the training recipe."""

import math
from dataclasses import dataclass

import numpy as np
import timm
import torch
from torch import nn
from torch.nn import functional as F

from lib.dataset import EMOTIONS

EPOCHS = 12
BATCH = 32
RATE = 1e-3
NETWORKS = {
    "small": "mobilenetv3_small_100.lamb_in1k",
}


class Reader(nn.Module):
    """Takes grey pictures from 0 to 255. Each one gets the same average and contrast first."""

    def __init__(self, net: nn.Module) -> None:
        super().__init__()
        self.net = net

    def even(self, x: torch.Tensor) -> torch.Tensor:
        middle = x.mean((1, 2, 3), keepdim=True)
        spread = ((x - middle) ** 2).mean((1, 2, 3), keepdim=True).sqrt()
        return (x - middle) / (spread + 1.0)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.net(self.even(x))


def from_zero() -> nn.Module:
    """Four small layers without any earlier training. Only to compare with."""
    layers: list[nn.Module] = []
    before = 1
    for after in (16, 32, 64, 128):
        layers += [
            nn.Conv2d(before, after, 3, 2, 1, bias=False),
            nn.BatchNorm2d(after),
            nn.ReLU(),
        ]
        before = after
    return nn.Sequential(
        *layers, nn.AdaptiveAvgPool2d(1), nn.Flatten(), nn.Dropout(0.2), nn.Linear(128, 5)
    )


def make(name: str) -> Reader:
    if name == "zero":
        return Reader(from_zero())
    return Reader(
        timm.create_model(
            NETWORKS[name], pretrained=True, in_chans=1, num_classes=len(EMOTIONS), drop_rate=0.2
        )
    )


@dataclass(frozen=True)
class Changes:
    flip: bool = True
    degrees: float = 12
    shift: float = 0.06
    zoom: float = 0.12
    brightness: float = 0.25


def change(x: torch.Tensor, how: Changes, chance: torch.Generator) -> torch.Tensor:
    """A small random turn, shift, zoom, flip and brightness for each picture."""

    def draw(most: float) -> torch.Tensor:
        return (torch.rand(len(x), generator=chance) * 2 - 1) * most

    turn, zoom = draw(math.radians(how.degrees)), 1 + draw(how.zoom)
    flip = torch.where((draw(1) > 0) & how.flip, -1.0, 1.0)
    wide = x.shape[3] / x.shape[2]
    move = torch.stack(
        [
            torch.stack([zoom * turn.cos() * flip, -zoom * turn.sin() / wide, draw(how.shift)], 1),
            torch.stack([zoom * turn.sin() * wide * flip, zoom * turn.cos(), draw(how.shift)], 1),
        ],
        1,
    )
    grid = F.affine_grid(move, list(x.shape), align_corners=False)
    x = F.grid_sample(x, grid, padding_mode="border", align_corners=False)
    power = (1 + draw(how.brightness))[:, None, None, None]
    return (x / 255).clamp(0, 1) ** power * 255


def train(name: str, x: np.ndarray, y: np.ndarray, how: Changes, seed: int = 0) -> Reader:
    torch.manual_seed(seed)
    chance = torch.Generator().manual_seed(seed)
    # This order of the numbers in memory is faster on a processor.
    model = make(name).to(memory_format=torch.channels_last)
    pictures, answers = torch.from_numpy(x)[:, None], torch.from_numpy(y)
    steps = len(x) // BATCH
    decide = torch.optim.AdamW(model.parameters(), lr=RATE, weight_decay=0.05)
    plan = torch.optim.lr_scheduler.OneCycleLR(
        decide, RATE, total_steps=EPOCHS * steps, pct_start=0.15
    )
    model.train()
    for _ in range(EPOCHS):
        order = torch.randperm(len(x), generator=chance)
        for step in range(steps):
            at = order[step * BATCH : (step + 1) * BATCH]
            batch = change(pictures[at].float(), how, chance)
            loss = F.cross_entropy(model(batch), answers[at], label_smoothing=0.1)
            decide.zero_grad()
            loss.backward()
            decide.step()
            plan.step()
    return model.eval()


@torch.no_grad()
def scores(model: Reader, x: np.ndarray) -> np.ndarray:
    parts = [
        model(torch.from_numpy(x[i : i + 64])[:, None].float()).softmax(1)
        for i in range(0, len(x), 64)
    ]
    return torch.cat(parts).numpy()


def heat_maps(model: Reader, x: np.ndarray, y: np.ndarray) -> np.ndarray:
    """Grad-CAM: which parts of the picture speak for the real emotion."""
    maps = []
    for i in range(0, len(x), 64):
        batch = torch.from_numpy(x[i : i + 64])[:, None].float()
        layer = model.net.forward_features(model.even(batch))
        layer.retain_grad()
        out = model.net.forward_head(layer)
        out.gather(1, torch.from_numpy(y[i : i + 64])[:, None]).sum().backward()
        heat = F.relu((layer.grad.mean((2, 3), keepdim=True) * layer).sum(1)).detach()
        maps.append(heat / heat.sum((1, 2), keepdim=True).clamp(min=1e-9))
    return torch.cat(maps).numpy()
