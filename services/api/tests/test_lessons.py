"""Saved lessons: the exact fields, the limits, and who may see them. On a real Postgres."""

import uuid
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, func, insert, select

from app.models import Account, Lesson, LessonMinute

Browsers = Callable[[], TestClient]


def minute(number: int = 0, **changes: Any) -> dict[str, Any]:
    return {
        "minute": number,
        "frames": 30,
        "heads_found": 600,
        "facing_front": 400,
        "turned_away": 150,
        "unclear": 50,
    } | changes


def lesson(**changes: Any) -> dict[str, Any]:
    return {
        "title": "Fractions",
        "note": "",
        "source": "video",
        "started_at": "2026-12-30T09:00:00.000Z",
        "duration_seconds": 119,
        "minutes": [minute(0), minute(1)],
    } | changes


def save(api: TestClient, lesson_id: str | None = None, **changes: Any) -> str:
    lesson_id = lesson_id or str(uuid.uuid4())
    response = api.put(f"/lessons/{lesson_id}", json=lesson(**changes))
    assert response.status_code in (200, 201), response.text
    return lesson_id


@pytest.fixture
def teacher(site_api: Browsers) -> TestClient:
    return signed_up(site_api, "teacher")


def signed_up(site_api: Browsers, username: str) -> TestClient:
    api = site_api()
    form = {"username": username, "password": "correct horse battery"}
    assert api.post("/account", json=form).status_code == 201
    return api


def test_a_lesson_comes_back_as_it_was_saved(teacher: TestClient, engine: Engine) -> None:
    sent = lesson(title="  Fractions  ", note="Loud street.\nWindows open.")
    lesson_id = str(uuid.uuid4())
    response = teacher.put(f"/lessons/{lesson_id}", json=sent)
    assert response.status_code == 201
    opened = teacher.get(f"/lessons/{lesson_id}").json()
    assert opened == sent | {
        "id": lesson_id,
        "title": "Fractions",
        "started_at": "2026-12-30T09:00:00Z",
    }
    with engine.connect() as connection:
        assert set(connection.execute(select(LessonMinute.looking_down)).scalars()) == {0}


def test_saving_again_does_not_make_two_lessons(teacher: TestClient) -> None:
    lesson_id = str(uuid.uuid4())
    first = teacher.put(f"/lessons/{lesson_id}", json=lesson())
    again = teacher.put(
        f"/lessons/{lesson_id}", json=lesson(note="Added later", minutes=[minute(0)])
    )
    assert (first.status_code, again.status_code) == (201, 200)
    assert len(teacher.get("/lessons").json()) == 1
    opened = teacher.get(f"/lessons/{lesson_id}").json()
    assert opened["note"] == "Added later"
    assert len(opened["minutes"]) == 2


def test_the_list_is_newest_first_and_short(teacher: TestClient) -> None:
    for day in ("2026-12-02", "2026-12-30", "2026-12-15"):
        save(teacher, title=day, started_at=f"{day}T09:00:00+05:30")
    lessons = teacher.get("/lessons").json()
    assert [item["title"] for item in lessons] == ["2026-12-30", "2026-12-15", "2026-12-02"]
    assert set(lessons[0]) == {"id", "title", "source", "started_at", "duration_seconds"}


def test_rename_and_edit_the_note(teacher: TestClient) -> None:
    lesson_id = save(teacher)
    response = teacher.patch(f"/lessons/{lesson_id}", json={"title": "New", "note": "Text"})
    assert response.status_code == 200
    opened = teacher.get(f"/lessons/{lesson_id}").json()
    assert (opened["title"], opened["note"]) == ("New", "Text")
    # The totals can't be changed afterwards.
    refused = teacher.patch(
        f"/lessons/{lesson_id}", json={"title": "New", "note": "", "minutes": []}
    )
    assert refused.status_code == 422


def test_delete(teacher: TestClient, engine: Engine) -> None:
    gone, kept = save(teacher), save(teacher)
    assert teacher.delete(f"/lessons/{gone}", headers=JSON).status_code == 204
    assert teacher.get(f"/lessons/{gone}").status_code == 404
    assert [item["id"] for item in teacher.get("/lessons").json()] == [kept]
    with engine.connect() as connection:
        assert connection.execute(select(func.count()).select_from(LessonMinute)).scalar_one() == 2


JSON = {"Content-Type": "application/json"}


def test_another_account_gets_the_same_answer_as_for_no_lesson(site_api: Browsers) -> None:
    teacher, stranger = signed_up(site_api, "teacher"), signed_up(site_api, "stranger")
    lesson_id = save(teacher, title="Private")
    nowhere = str(uuid.uuid4())
    change = {"title": "Mine now", "note": ""}
    for found in (lesson_id, nowhere):
        path = f"/lessons/{found}"
        answers = [
            stranger.get(path),
            stranger.patch(path, json=change),
            stranger.delete(path, headers=JSON),
        ]
        if found == lesson_id:
            answers.append(stranger.put(path, json=lesson()))
        for response in answers:
            assert response.status_code == 404
            assert response.json() == {"detail": "There is no lesson here."}
    assert stranger.get("/lessons").json() == []
    assert stranger.get("/lessons/not-an-id").json() == {"detail": "There is no lesson here."}
    assert teacher.get(f"/lessons/{lesson_id}").json()["title"] == "Private"


def test_without_a_sign_in_nothing_works(api: TestClient) -> None:
    path = f"/lessons/{uuid.uuid4()}"
    for response in (
        api.get("/lessons"),
        api.get(path),
        api.put(path, json=lesson()),
        api.patch(path, json={"title": "x", "note": ""}),
        api.delete(path, headers=JSON),
    ):
        assert response.status_code == 401


@pytest.mark.parametrize(
    "changes",
    [
        {"students": ["Anna"]},
        {"picture": "data:image/png;base64,AAAA"},
        {"id": str(uuid.uuid4())},
        {"account_id": str(uuid.uuid4())},
        {"minutes": [minute(names=["Anna"])]},
        {"minutes": [minute(looking_down=0)]},
        {"title": ""},
        {"title": "   "},
        {"title": "x" * 101},
        {"title": "a\x00b"},
        {"title": 5},
        {"note": "x" * 2_001},
        {"note": "a\x00b"},
        {"note": None},
        {"source": "phone"},
        {"started_at": "yesterday"},
        {"started_at": "2026-12-30T09:00:00"},
        {"duration_seconds": -1},
        {"duration_seconds": 18_001},
        {"duration_seconds": 119.5},
        {"duration_seconds": 59},
        {"minutes": []},
        {"minutes": [minute(1), minute(0)]},
        {"minutes": [minute(0), minute(0)]},
        {"minutes": [minute(-1)]},
        {"minutes": [minute(300)], "duration_seconds": 18_000},
        {"minutes": [minute(frames=0)]},
        {"minutes": [minute(frames=121)]},
        {"minutes": [minute(facing_front=399)]},
        {"minutes": [minute(facing_front=-1, turned_away=551)]},
        {"minutes": [minute(facing_front=400.0)]},
        {"minutes": [minute(facing_front="400")]},
        {"minutes": [minute(facing_front=True, heads_found=201)]},
        {"minutes": [minute(facing_front=100_001, heads_found=100_201)]},
    ],
)
def test_anything_else_is_refused(
    teacher: TestClient, engine: Engine, changes: dict[str, Any]
) -> None:
    response = teacher.put(f"/lessons/{uuid.uuid4()}", json=lesson(**changes))
    assert response.status_code == 422, response.text
    assert response.json()["detail"].startswith("This can't be saved.")
    assert "Anna" not in response.text
    with engine.connect() as connection:
        assert connection.execute(select(func.count()).select_from(Lesson)).scalar_one() == 0


@pytest.mark.parametrize("missing", list(lesson()))
def test_every_field_is_needed(teacher: TestClient, missing: str) -> None:
    sent = lesson()
    del sent[missing]
    assert teacher.put(f"/lessons/{uuid.uuid4()}", json=sent).status_code == 422


def test_a_lesson_of_300_minutes_fits_and_301_do_not(teacher: TestClient) -> None:
    longest = lesson(
        note="é" * 2_000,
        duration_seconds=18_000,
        minutes=[minute(n, frames=30) for n in range(300)],
    )
    lesson_id = str(uuid.uuid4())
    assert teacher.put(f"/lessons/{lesson_id}", json=longest).status_code == 201
    assert len(teacher.get(f"/lessons/{lesson_id}").json()["minutes"]) == 300
    longest["minutes"].append(minute(300))
    assert teacher.put(f"/lessons/{uuid.uuid4()}", json=longest).status_code == 422


def test_an_account_has_at_most_100_lessons(teacher: TestClient, engine: Engine) -> None:
    with engine.begin() as connection:
        owner = connection.execute(select(Account.id)).scalar_one()
        connection.execute(
            insert(Lesson),
            [
                {
                    "id": uuid.uuid4(),
                    "account_id": owner,
                    "title": "x",
                    "note": "",
                    "source": "video",
                    "started_at": datetime.now(UTC),
                    "duration_seconds": 0,
                }
                for _ in range(99)
            ],
        )
    last = save(teacher)
    full = teacher.put(f"/lessons/{uuid.uuid4()}", json=lesson())
    assert full.status_code == 409
    assert "100 saved lessons" in full.json()["detail"]
    # A lesson that is already saved can still be saved again.
    assert teacher.put(f"/lessons/{last}", json=lesson(note="x")).status_code == 200
