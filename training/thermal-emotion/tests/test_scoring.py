from pathlib import Path

import numpy as np

from lib.dataset import match
from lib.scoring import (
    compare,
    confusion,
    macro_f1,
    not_sure_limit,
    replace_rule,
    rule,
    score,
)

TRUTH = np.tile(np.arange(5), 40)
PERSON = np.repeat(np.arange(1, 11), 20)


def test_all_right() -> None:
    result = score(TRUTH, TRUTH, PERSON)
    assert (result["accuracy"], result["macro_f1"], result["guess"]) == (1, 1, 0.2)
    assert result["range"] == [1, 1]
    assert rule(result)["passed"]


def test_always_the_same_answer_is_only_guessing() -> None:
    result = score(TRUTH, np.zeros_like(TRUTH), PERSON)
    assert result["accuracy"] == 0.2
    assert not rule(result)["passed"]


def test_seven_good_people_are_not_enough() -> None:
    answers = np.where(PERSON <= 7, TRUTH, (TRUTH + 1) % 5)
    result = rule(score(TRUTH, answers, PERSON))
    assert result["people_better_than_guess"] == 7
    assert result["range_above_guess"]
    assert not result["passed"]


def test_the_table_has_real_emotions_in_rows() -> None:
    table = confusion(np.array([0, 0, 1]), np.array([0, 1, 1]))
    assert table[0].tolist() == [1, 1, 0, 0, 0]
    # Two of the five emotions have an F1 of 2/3, and the others were never seen.
    assert abs(macro_f1(table) - (2 / 3 + 2 / 3) / 5) < 1e-9


def test_the_limit_is_the_first_one_that_is_right_often_enough() -> None:
    top = np.repeat([0.3, 0.5, 0.7], 100)
    right = np.concatenate([np.zeros(100), np.arange(100) < 50, np.arange(100) < 80])
    result = not_sure_limit(top, right)
    assert result["limit"] == 0.31
    assert result["accuracy_when_sure"] == 0.65


def test_a_person_is_known_only_when_one_folder_has_the_same_file() -> None:
    def person(number: int, name: str) -> Path:
        return Path(f"people/x/{number}/IRON/{name}")

    people = {person(5, "a"): "hash-a", person(7, "a"): "hash-a", person(3, "b"): "hash-b"}
    first, second, third = (Path(f"emotion/x/sad/IRON/{n}") for n in "abc")
    emotions = {first: "hash-a", second: "hash-b", third: "hash-c"}
    assert match(emotions, people) == {first: None, second: 3, third: None}


def test_a_new_model_must_be_better_for_seven_people() -> None:
    wrong = (TRUTH + 1) % 5
    first = np.where(np.arange(len(TRUTH)) % 2 == 0, TRUTH, wrong)
    for better, passed in ((6, False), (7, True)):
        # Everybody else stays exactly as good as before.
        new = np.where(better >= PERSON, TRUTH, first)
        step = compare(TRUTH, first, new, PERSON)
        assert step["people_better"] == better
        assert step["people"] == [0.5] * better + [0] * (10 - better)
        assert step["difference"] == better / 20
        assert step["range"][0] <= step["difference"] <= step["range"][1]
        assert replace_rule(score(TRUTH, new, PERSON), step)["passed"] is passed


def test_a_model_that_is_worse_on_average_does_not_replace() -> None:
    # A little better for eight people, and much worse for two.
    place = np.arange(len(TRUTH)) % 20
    wrong = (TRUTH + 1) % 5
    first = np.where(place < 16, TRUTH, wrong)
    new = np.where(PERSON <= 8, np.where(place < 17, TRUTH, wrong), wrong)
    step = compare(TRUTH, first, new, PERSON)
    result = replace_rule(score(TRUTH, new, PERSON), step)
    assert step["people_better"] == 8
    assert result["passes_page_rule"]
    assert not result["better_on_average"]
    assert not result["passed"]
