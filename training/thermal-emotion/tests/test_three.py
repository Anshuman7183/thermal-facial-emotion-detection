import numpy as np

from lib.three import MENDELEY, TUFTS, fair_draw, parts_of, rule, score_all

# 10 Mendeley people with 12 pictures each, and 25 Tufts people with 3 each.
PERSON = np.concatenate([np.repeat(np.arange(1, 11), 12), np.repeat(np.arange(1001, 1026), 3)])
DATASET = np.where(PERSON > 1000, TUFTS, MENDELEY)
TRUTH = np.arange(len(PERSON)) % 3


def test_nobody_is_in_two_parts() -> None:
    part = parts_of(PERSON, DATASET)
    for p in np.unique(PERSON):
        assert len(np.unique(part[p == PERSON])) == 1
    for number in range(1, 11):
        here = np.unique(PERSON[part == number])
        assert (here < 1000).sum() == 1
        assert 2 <= (here > 1000).sum() <= 3


def test_batches_are_half_and_half_and_fair_to_people() -> None:
    use = np.flatnonzero(parts_of(PERSON, DATASET) != 1)
    order = fair_draw(use, PERSON, DATASET, 32)(32 * 45)
    assert set(order) <= set(use)
    for batch in order.reshape(-1, 32):
        assert (DATASET[batch] == TUFTS).sum() == 16
    for source in (MENDELEY, TUFTS):
        drawn = PERSON[order[DATASET[order] == source]]
        counts = np.unique(drawn, return_counts=True)[1]
        assert counts.max() - counts.min() <= 1


def test_each_person_counts_the_same() -> None:
    # Right for all Tufts people only. They have fewer pictures, but they are more people.
    answers = np.where(DATASET == TUFTS, TRUTH, (TRUTH + 1) % 3)
    result = score_all(TRUTH, answers, PERSON, DATASET)
    assert result["accuracy"] == round(25 / 35, 4)
    assert result["guess"] == 0.3333
    assert (result["mendeley"]["accuracy"], result["tufts"]["accuracy"]) == (0, 1)
    assert not rule(result)["passed"]


def test_the_rule() -> None:
    assert rule(score_all(TRUTH, TRUTH, PERSON, DATASET))["passed"]
    guessing = score_all(TRUTH, np.zeros_like(TRUTH), PERSON, DATASET)
    assert not rule(guessing)["passed"]
    assert guessing["accuracy"] == guessing["guess"]
    seven = np.where((PERSON <= 7) | (PERSON > 1000), TRUTH, (TRUTH + 1) % 3)
    assert rule(score_all(TRUTH, seven, PERSON, DATASET))["mendeley_people_better_than_guess"] == 7
    assert not rule(score_all(TRUTH, seven, PERSON, DATASET))["passed"]
