"""The rules the database itself enforces, checked on a real Postgres."""

import uuid
from typing import Any

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.runtime.migration import MigrationContext
from sqlalchemy import Connection, Engine, delete, func, insert, inspect, select
from sqlalchemy.exc import IntegrityError

from app.db import alembic_config
from app.models import Base, Lesson, LessonMinute


def add_lesson(connection: Connection, **changes: Any) -> uuid.UUID:
    values = {
        "title": "Test lesson",
        "source": "sample",
        "started_at": func.now(),
        "duration_seconds": 60,
    }
    return connection.execute(
        insert(Lesson).values(values | changes).returning(Lesson.id)
    ).scalar_one()


def add_minute(connection: Connection, lesson_id: uuid.UUID, **changes: int) -> None:
    values = {
        "minute": 0,
        "faces_found": 10,
        "facing_front": 6,
        "looking_down": 2,
        "turned_away": 1,
        "unclear": 1,
    }
    connection.execute(insert(LessonMinute).values(lesson_id=lesson_id, **(values | changes)))


def count_minutes(connection: Connection) -> int:
    return connection.execute(select(func.count()).select_from(LessonMinute)).scalar_one()


def test_a_correct_lesson_is_saved(connection: Connection) -> None:
    lesson_id = add_lesson(connection)
    add_minute(connection, lesson_id, minute=0)
    add_minute(connection, lesson_id, minute=1)
    assert count_minutes(connection) == 2


@pytest.mark.parametrize("source", ["sample", "video", "webcam"])
def test_known_sources_are_saved(connection: Connection, source: str) -> None:
    add_lesson(connection, source=source)


@pytest.mark.parametrize(
    ("changes", "rule"),
    [
        ({"source": "phone"}, "known_source"),
        ({"duration_seconds": -1}, "duration_not_negative"),
    ],
)
def test_a_wrong_lesson_is_refused(
    connection: Connection, changes: dict[str, Any], rule: str
) -> None:
    with pytest.raises(IntegrityError, match=rule):
        add_lesson(connection, **changes)


@pytest.mark.parametrize(
    ("changes", "rule"),
    [
        ({"minute": -1}, "not_negative"),
        # Each of these still adds up, so only the "not negative" rule can refuse it.
        ({"faces_found": -1, "facing_front": -5}, "not_negative"),
        ({"facing_front": -1, "looking_down": 9}, "not_negative"),
        ({"looking_down": -1, "facing_front": 9}, "not_negative"),
        ({"turned_away": -1, "facing_front": 8}, "not_negative"),
        ({"unclear": -1, "facing_front": 8}, "not_negative"),
        ({"faces_found": 11}, "groups_add_up"),
        ({"unclear": 0}, "groups_add_up"),
    ],
)
def test_wrong_counts_are_refused(
    connection: Connection, changes: dict[str, int], rule: str
) -> None:
    lesson_id = add_lesson(connection)
    with pytest.raises(IntegrityError, match=rule):
        add_minute(connection, lesson_id, **changes)


def test_a_minute_can_be_saved_only_once(connection: Connection) -> None:
    lesson_id = add_lesson(connection)
    add_minute(connection, lesson_id)
    with pytest.raises(IntegrityError, match="pk_lesson_minutes"):
        add_minute(connection, lesson_id)


def test_a_minute_needs_a_lesson(connection: Connection) -> None:
    with pytest.raises(IntegrityError, match="fk_lesson_minutes_lesson_id"):
        add_minute(connection, uuid.uuid4())


def test_deleting_a_lesson_deletes_only_its_minutes(connection: Connection) -> None:
    first, second = add_lesson(connection), add_lesson(connection)
    add_minute(connection, first)
    add_minute(connection, second)
    connection.execute(delete(Lesson).where(Lesson.id == first))
    left = connection.execute(select(LessonMinute.lesson_id)).scalars().all()
    assert left == [second]


def test_migration_goes_up_down_and_up_again(database_url: str, engine: Engine) -> None:
    ours = {"lessons", "lesson_minutes"}
    config = alembic_config(database_url)
    command.upgrade(config, "head")
    assert ours <= set(inspect(engine).get_table_names())
    command.downgrade(config, "base")
    assert not ours & set(inspect(engine).get_table_names())
    command.upgrade(config, "head")
    assert ours <= set(inspect(engine).get_table_names())


def test_migration_matches_the_models(connection: Connection) -> None:
    assert compare_metadata(MigrationContext.configure(connection), Base.metadata) == []
