"""The numbers in docs/RESULTS.md. Every score for "looking down" comes from here."""

import numpy as np


def share(part: float, whole: float) -> float:
    return float(part / whole) if whole else float("nan")


def down_scores(said_down: np.ndarray, is_down: np.ndarray) -> dict[str, float]:
    """Compares yes or no answers with the marks."""
    said_down, is_down = np.asarray(said_down, bool), np.asarray(is_down, bool)
    both = (said_down & is_down).sum()
    return {
        "heads": len(is_down),
        "right": share((said_down == is_down).sum(), len(is_down)),
        # Always giving the most common answer. A useful model must beat this.
        "always_guess": max(is_down.mean(), 1 - is_down.mean()) if len(is_down) else float("nan"),
        "found": share(both, is_down.sum()),  # Of the lowered heads, how many are found.
        "correct": share(both, said_down.sum()),  # Of the "down" answers, how many are right.
        "marked_down": int(is_down.sum()),
        "said_down": int(said_down.sum()),
    }


def auc(scores: np.ndarray, is_down: np.ndarray) -> float:
    """How often a lowered head gets a higher score than another head. 0.5 is guessing."""
    scores, is_down = np.asarray(scores, float), np.asarray(is_down, bool)
    _, place, count = np.unique(scores, return_inverse=True, return_counts=True)
    rank = (np.cumsum(count) - (count - 1) / 2)[place]  # Equal scores share one rank.
    yes, no = is_down.sum(), (~is_down).sum()
    if not yes or not no:
        return float("nan")
    return float((rank[is_down].sum() - yes * (yes + 1) / 2) / (yes * no))


def matching_threshold(scores: np.ndarray, is_down: np.ndarray) -> float:
    """The threshold where as many heads are called "down" as were marked "down".

    The page shows class totals, so a missed head and a false one may cancel out.
    """
    high_first = np.sort(np.asarray(scores, float))[::-1]
    count = int(np.asarray(is_down, bool).sum())
    if count == 0:
        return 1.0
    if count == len(high_first):
        return 0.0
    return float((high_first[count - 1] + high_first[count]) / 2)


def range_over_videos(score, videos: np.ndarray, times: int = 2000, seed: int = 0):
    """A 95% range, made by drawing whole videos again and again, with repeats.

    Heads from one video look alike, so drawing single heads would make the range too narrow.
    `score` gets the numbers of the chosen heads and returns one number.
    """
    random = np.random.default_rng(seed)
    videos = np.asarray(videos)
    names = np.unique(videos)
    heads = {name: np.flatnonzero(videos == name) for name in names}
    values = [
        score(np.concatenate([heads[name] for name in random.choice(names, len(names))]))
        for _ in range(times)
    ]
    low, high = np.nanpercentile(values, [2.5, 97.5])
    return float(low), float(high)


def passes_rule(scores: dict[str, float]) -> bool:
    """The rule from before the test. Only then does the group go on the page."""
    return (
        scores["correct"] >= 0.65
        and scores["found"] >= 0.65
        and scores["right"] > scores["always_guess"]
    )


def agreement(first: list[str], second: list[str]) -> dict[str, float]:
    """How often the same head got the same mark twice, for all marks and for "down" or not."""
    same = [a == b for a, b in zip(first, second, strict=True)]
    same_down = [(a == "d") == (b == "d") for a, b in zip(first, second, strict=True)]
    return {
        "heads": len(same),
        "same": share(sum(same), len(same)),
        "same_down": share(sum(same_down), len(same_down)),
    }


def heads_found(partner: list[int], wrong: set[int], boxes: int, missed: int) -> dict[str, int]:
    """Counts found, missed and false heads for one class size.

    All class sizes together gave `boxes` boxes. The marker clicked the `wrong` ones and `missed`
    heads without a box. `partner` says, for each box of this one size, which of them it is.
    """
    true_heads = set(range(boxes)) - wrong
    found = len(true_heads & set(partner))
    return {
        "heads": len(true_heads) + missed,
        "found": found,
        "missed": len(true_heads) + missed - found,
        "false": len(partner) - found,  # Boxes on something else, and second boxes on one head.
    }
