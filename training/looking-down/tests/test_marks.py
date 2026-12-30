import numpy as np

from lib.marks import DOWN, NO_MARK, NOT_DOWN, marks_for_heads, read_marks


def head(x, y, size=0.1):
    return [x - size / 2, y - size / 2, x + size / 2, y + size / 2, 0.9, 7]


def test_read_marks():
    table = read_marks("0 0.5 0.5 0.2 0.4\n1 0.1 0.1 0.1 0.1\n")
    assert np.allclose(table[0], [0, 0.4, 0.3, 0.6, 0.7])
    assert read_marks("").shape == (0, 5)


def test_a_mark_belongs_to_the_head_at_the_top_of_its_box():
    heads = np.array([head(0.5, 0.36), head(0.5, 0.6), head(0.9, 0.9)])
    bow = read_marks("0 0.5 0.5 0.3 0.4")
    assert marks_for_heads(heads, bow).tolist() == [DOWN, NO_MARK, NO_MARK]


def test_two_heads_that_fit_the_same_get_no_mark():
    heads = np.array([head(0.45, 0.36), head(0.55, 0.36)])
    assert marks_for_heads(heads, read_marks("0 0.5 0.5 0.3 0.4")).tolist() == [NO_MARK, NO_MARK]


def test_a_head_marked_as_turned_and_as_bowed_is_down():
    heads = np.array([head(0.5, 0.36)])
    both = "0 0.5 0.5 0.3 0.4\n1 0.5 0.5 0.3 0.4"
    assert marks_for_heads(heads, read_marks(both)).tolist() == [DOWN]
    assert marks_for_heads(heads, read_marks("1 0.5 0.5 0.3 0.4")).tolist() == [NOT_DOWN]
