import numpy as np
import pytest

from lib.scoring import (
    agreement,
    auc,
    down_scores,
    heads_found,
    matching_threshold,
    passes_rule,
    range_over_videos,
)


def test_down_scores():
    said = [True, True, True, False, False, False, False, False, False, False]
    marked = [True, True, False, True, True, False, False, False, False, False]
    scores = down_scores(said, marked)
    assert scores["right"] == pytest.approx(0.7)
    assert scores["always_guess"] == pytest.approx(0.6)
    assert scores["found"] == pytest.approx(2 / 4)
    assert scores["correct"] == pytest.approx(2 / 3)


def test_always_guess_picks_the_most_common_answer():
    assert down_scores([True] * 4, [True, True, True, False])["always_guess"] == 0.75


def test_auc():
    assert auc([0.1, 0.2, 0.8, 0.9], [False, False, True, True]) == 1
    assert auc([0.9, 0.8, 0.2, 0.1], [False, False, True, True]) == 0
    assert auc([0.5, 0.5, 0.5, 0.5], [False, False, True, True]) == 0.5
    assert auc([0.1, 0.4, 0.35, 0.8], [False, False, True, True]) == 0.75


def test_threshold_calls_as_many_heads_down_as_were_marked():
    random = np.random.default_rng(0)
    scores, marked = random.random(500), random.random(500) < 0.3
    assert (scores > matching_threshold(scores, marked)).sum() == marked.sum()


def test_range_is_drawn_from_whole_videos():
    # All heads of a video have the same value, so 4 videos say much less than 400 heads.
    videos = np.repeat([1, 2, 3, 4], 100)
    value = np.repeat([0.0, 1.0, 0.0, 1.0], 100)
    low, high = range_over_videos(lambda heads: value[heads].mean(), videos)
    assert low == 0
    assert high == 1


@pytest.mark.parametrize(
    ("correct", "found", "right", "passed"),
    [(0.65, 0.65, 0.8, True), (0.64, 0.9, 0.8, False), (0.9, 0.64, 0.8, False),
     (0.9, 0.9, 0.7, False)],
)  # fmt: skip
def test_the_rule(correct, found, right, passed):
    scores = {"correct": correct, "found": found, "right": right, "always_guess": 0.7}
    assert passes_rule(scores) is passed


def test_agreement_with_oneself():
    result = agreement(["d", "f", "a", "c"], ["d", "a", "a", "d"])
    assert result == {"heads": 4, "same": 0.5, "same_down": 0.75}


def test_heads_found_missed_and_false():
    # Six boxes in all, number 5 is not a head, and one head has no box.
    result = heads_found(partner=[0, 1, 2, 2, 5], wrong={5}, boxes=6, missed=1)
    assert result == {"heads": 6, "found": 3, "missed": 3, "false": 2}
