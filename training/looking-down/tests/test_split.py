from lib.split import LEFT_OUT, TEST, VALIDATION, side_of, video_of


def test_a_whole_video_is_on_one_side():
    for video in range(200):
        sides = {side_of(f"{video}_{number:03}.jpg") for number in range(50)}
        assert len(sides) == 1


def test_no_video_is_on_two_sides():
    assert not TEST & VALIDATION


def test_videos_from_one_room_stay_together():
    assert side_of("133_001.jpg") == side_of("137_001.jpg")
    assert side_of("11_001.jpg") == side_of("12_001.jpg")


def test_pictures_without_a_number_are_for_training_only():
    assert video_of("0022039.jpg") is None
    assert side_of("0022039.jpg") == "training"


def test_pictures_that_look_like_a_test_room_are_left_out():
    assert {side_of(name) for name in LEFT_OUT} == {"left out"}
