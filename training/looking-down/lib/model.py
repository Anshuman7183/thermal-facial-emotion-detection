"""The small network, how it is trained, and how it answers. Needs PyTorch."""

import copy

import numpy as np
import timm
import torch
from torch.nn import functional

SMALL = "mobilenetv3_small_100.lamb_in1k"
OTHER = "mobilenetv4_conv_small.e2400_r224_in1k"

BATCH = 64
# The averages and spreads of ImageNet's colours, which the network was first trained with.
MEAN = torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1)
SPREAD = torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1)


class LookingDown(torch.nn.Module):
    """Squares with colours from 0 to 1 go in. How likely each head looks down comes out."""

    def __init__(self, name: str = SMALL):
        super().__init__()
        self.network = timm.create_model(name, pretrained=True, num_classes=1, drop_rate=0.2)
        self.register_buffer("mean", MEAN)
        self.register_buffer("spread", SPREAD)

    def logits(self, squares):
        return self.network((squares - self.mean) / self.spread)[:, 0]

    def forward(self, squares):
        return torch.sigmoid(self.logits(squares))


def to_input(squares: np.ndarray) -> torch.Tensor:
    return torch.from_numpy(np.ascontiguousarray(squares)).permute(0, 3, 1, 2).float() / 255


def fast(tensor_or_model):
    """The same numbers in another order in memory. A step then takes about a third less time."""
    return tensor_or_model.to(memory_format=torch.channels_last)


def change(x: torch.Tensor, random: torch.Generator) -> torch.Tensor:
    """Makes each picture a little different every time, like other rooms and cameras would."""

    def between(low: float, high: float) -> torch.Tensor:
        return low + (high - low) * torch.rand(len(x), 1, 1, 1, generator=random)

    # Mirrored half of the time, moved, turned a little and made larger or smaller.
    turn = between(-0.12, 0.12)[:, 0, 0, 0]
    zoom = between(0.85, 1.18)[:, 0, 0, 0]
    mirror = torch.where(torch.rand(len(x), generator=random) < 0.5, -1.0, 1.0)
    place = torch.zeros(len(x), 2, 3)
    place[:, 0, 0] = torch.cos(turn) * zoom * mirror
    place[:, 0, 1] = -torch.sin(turn) * zoom
    place[:, 1, 0] = torch.sin(turn) * zoom * mirror
    place[:, 1, 1] = torch.cos(turn) * zoom
    place[:, 0, 2] = between(-0.14, 0.14)[:, 0, 0, 0]
    place[:, 1, 2] = between(-0.14, 0.14)[:, 0, 0, 0]
    grid = functional.affine_grid(place, list(x.shape), align_corners=False)
    x = functional.grid_sample(x, grid, padding_mode="border", align_corners=False)

    # Blurrier, like a small head from the back of the room. One amount for the whole batch.
    if torch.rand(1, generator=random) < 0.5:
        size = int(torch.randint(24, 96, (1,), generator=random))
        x = functional.interpolate(x, size=size, mode="area")
        x = functional.interpolate(x, size=128, mode="bilinear", align_corners=False)

    # Darker or brighter, more or less contrast, and greyer.
    x = x * between(0.55, 1.4)
    middle = x.mean((1, 2, 3), keepdim=True)
    x = (x - middle) * between(0.7, 1.3) + middle
    grey = x.mean(1, keepdim=True)
    x = grey + (x - grey) * between(0.1, 1.2)
    return x.clamp(0, 1)


def train(squares, is_down, weight, *, seed, name=SMALL, rounds=10, per_round=6400, rate=6e-4):
    """Fine-tunes the network. `weight` says how often each head is drawn.

    Returns the moving average of the network, which swings less than the last step.
    """
    torch.manual_seed(seed)
    random = torch.Generator().manual_seed(seed)
    model = fast(LookingDown(name))
    average = copy.deepcopy(model).eval()
    steps = rounds * per_round // BATCH
    improve = torch.optim.AdamW(model.parameters(), lr=rate, weight_decay=0.02)
    plan = torch.optim.lr_scheduler.OneCycleLR(improve, rate, total_steps=steps, pct_start=0.15)
    chance = torch.as_tensor(np.asarray(weight), dtype=torch.double)
    target = torch.as_tensor(np.asarray(is_down), dtype=torch.float32)
    # Marks can be wrong, so the network never aims for a full 0 or 1.
    target = target * 0.9 + 0.05

    for step in range(steps):
        chosen = torch.multinomial(chance, BATCH, replacement=True, generator=random)
        x = change(to_input(squares[chosen.numpy()]), random)
        model.train()
        loss = functional.binary_cross_entropy_with_logits(model.logits(fast(x)), target[chosen])
        improve.zero_grad()
        loss.backward()
        improve.step()
        plan.step()
        keep = min(0.99, (step + 1) / (step + 10))
        with torch.no_grad():
            for old, new in zip(
                average.state_dict().values(), model.state_dict().values(), strict=True
            ):
                if old.is_floating_point():
                    old.lerp_(new, 1 - keep)
                else:
                    old.copy_(new)
    return average


@torch.inference_mode()
def answer(model, squares, batch: int = 256) -> np.ndarray:
    """How likely it is that each head looks down, from 0 to 1."""
    parts = [
        model(fast(to_input(squares[i : i + batch]))).numpy() for i in range(0, len(squares), batch)
    ]
    return np.concatenate(parts)
