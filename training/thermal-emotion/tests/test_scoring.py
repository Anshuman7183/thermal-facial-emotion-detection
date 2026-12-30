from pathlib import Path

import numpy as np

from lib.dataset import match
from lib.scoring import confusion, macro_f1, not_sure_limit, rule, score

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
