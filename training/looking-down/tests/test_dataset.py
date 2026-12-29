import numpy as np
import pytest

from lib import dataset
from lib.dataset import SHARES, hand_marks, put_together
from lib.marks import DOWN, NO_MARK, NOT_DOWN


def test_which_heads_are_used_for_training():
    marks = np.array([DOWN, NOT_DOWN, NOT_DOWN, NO_MARK, NO_MARK, DOWN, DOWN])
    by_hand = np.array([NO_MARK, NO_MARK, NO_MARK, NO_MARK, NO_MARK, NOT_DOWN, NO_MARK])
    seen = np.array([False, False, False, False, False, True, True])
    score = np.array([0.5, 0.5, 0.95, 0.05, 0.5, 0.5, 0.5])

    is_down, weight, group = put_together(marks, by_hand, seen, score)
    assert group.tolist() == [
        "bow",
        "turned",
        "not used",  # Called turned, but clearly down.
        "unmarked",
        "not used",  # Unmarked and not clear.
        "by hand",
        "not used",  # Could not be told.
    ]
    assert is_down[[0, 1, 3, 5]].tolist() == [True, False, False, False]
    assert (weight > 0).tolist() == (group != "not used").tolist()
    assert weight.sum() == pytest.approx(sum(SHARES.values()))


def test_unmarked_heads_are_never_used_without_a_check():
    marks = np.array([DOWN, NO_MARK])
    _, weight, _ = put_together(marks, np.full(2, NO_MARK), np.zeros(2, bool))
    assert weight[1] == 0


def test_hand_marks_go_to_the_right_heads(tmp_path, monkeypatch):
    monkeypatch.setattr(dataset, "MARKS", tmp_path)
    (tmp_path / "try.json").write_text('{"rows": [3, 0, 2]}')
    (tmp_path / "try.txt").write_text("d n\nx\n")
    answer, seen = hand_marks("try", 5)
    assert answer.tolist() == [NOT_DOWN, NO_MARK, NO_MARK, DOWN, NO_MARK]
    assert seen.tolist() == [True, False, True, True, False]
    (tmp_path / "try.txt").write_text("dn")
    with pytest.raises(ValueError, match="2 marks for 3 heads"):
        hand_marks("try", 5)
