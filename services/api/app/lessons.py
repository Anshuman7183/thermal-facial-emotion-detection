"""Saved lessons: class totals for each minute, a title and a note. Each belongs to one account."""

import uuid
from datetime import UTC
from typing import Annotated, Literal, Self

from fastapi import APIRouter, HTTPException, Response
from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    Field,
    StrictInt,
    StringConstraints,
    model_validator,
)
from sqlalchemy import RowMapping, delete, func, insert, select, update

from app.accounts import Database, Form, SignedInOwner
from app.models import Account, Lesson, LessonMinute

MOST_LESSONS = 100
MOST_MINUTES = 300

# Postgres can't store a zero byte in text.
Title = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=100, pattern=r"^[^\x00]*$"),
]
Note = Annotated[
    str, StringConstraints(strip_whitespace=True, max_length=2_000, pattern=r"^[^\x00]*$")
]
# The database answers in its own time zone.
InUtc = Annotated[AwareDatetime, AfterValidator(lambda time: time.astimezone(UTC))]
Count = Annotated[StrictInt, Field(ge=0, le=100_000)]


class Minute(Form):
    """Each group added up over the frames of this minute."""

    minute: Annotated[StrictInt, Field(ge=0, lt=MOST_MINUTES)]
    # The site reads at most 30 frames a minute.
    frames: Annotated[StrictInt, Field(ge=1, le=120)]
    heads_found: Count
    facing_front: Count
    turned_away: Count
    unclear: Count

    @model_validator(mode="after")
    def groups_add_up(self) -> Self:
        if self.facing_front + self.turned_away + self.unclear != self.heads_found:
            raise ValueError("The groups of a minute don't add up to the heads found.")
        return self


class NewLesson(Form):
    title: Title
    note: Note
    source: Literal["sample", "video", "webcam"]
    started_at: AwareDatetime
    duration_seconds: Annotated[StrictInt, Field(ge=0, le=MOST_MINUTES * 60)]
    minutes: Annotated[list[Minute], Field(min_length=1, max_length=MOST_MINUTES)]

    @model_validator(mode="after")
    def minutes_fit(self) -> Self:
        numbers = [minute.minute for minute in self.minutes]
        if numbers != sorted(set(numbers)):
            raise ValueError("The minutes must be in order, each one once.")
        if numbers[-1] * 60 > self.duration_seconds:
            raise ValueError("The last minute is after the end of the lesson.")
        return self


class LessonChange(Form):
    title: Title
    note: Note


class LessonInList(BaseModel):
    id: uuid.UUID
    title: str
    source: str
    started_at: InUtc
    duration_seconds: int


class SavedLesson(LessonInList):
    note: str
    minutes: list[Minute]


IN_LIST = (
    Lesson.id,
    Lesson.title,
    Lesson.source,
    Lesson.started_at,
    Lesson.duration_seconds,
)

# The same answer for a lesson that does not exist and for somebody else's lesson.
NOT_FOUND = HTTPException(404, "There is no lesson here.")

router = APIRouter(prefix="/lessons")


@router.get("")
def list_lessons(engine: Database, owner: SignedInOwner) -> list[LessonInList]:
    with engine.connect() as connection:
        rows = connection.execute(
            select(*IN_LIST)
            .where(Lesson.account_id == owner.id)
            .order_by(Lesson.started_at.desc(), Lesson.id)
        ).mappings()
        return [LessonInList(**row) for row in rows]


@router.put("/{lesson_id}")
def save_lesson(
    lesson_id: uuid.UUID,
    lesson: NewLesson,
    response: Response,
    engine: Database,
    owner: SignedInOwner,
) -> LessonInList:
    """Saving the same lesson again only updates its title and note, so a retry is safe."""
    with engine.begin() as connection:
        # One save at a time for each account, so the number of lessons can't pass the limit.
        connection.execute(select(Account.id).where(Account.id == owner.id).with_for_update())
        found = connection.execute(
            select(Lesson.account_id).where(Lesson.id == lesson_id)
        ).scalar_one_or_none()
        if found is not None and found != owner.id:
            raise NOT_FOUND
        if found is not None:
            saved = connection.execute(
                update(Lesson)
                .where(Lesson.id == lesson_id)
                .values(title=lesson.title, note=lesson.note)
                .returning(*IN_LIST)
            )
            return _in_list(saved.mappings().one())

        count = connection.execute(
            select(func.count()).select_from(Lesson).where(Lesson.account_id == owner.id)
        ).scalar_one()
        if count >= MOST_LESSONS:
            raise HTTPException(
                409, "You have 100 saved lessons, which is the most. Delete one first."
            )
        saved = connection.execute(
            insert(Lesson)
            .values(id=lesson_id, account_id=owner.id, **lesson.model_dump(exclude={"minutes"}))
            .returning(*IN_LIST)
        )
        row = saved.mappings().one()
        connection.execute(
            insert(LessonMinute),
            [
                {"lesson_id": lesson_id, "looking_down": 0, **minute.model_dump()}
                for minute in lesson.minutes
            ],
        )
        response.status_code = 201
        return _in_list(row)


def _in_list(row: RowMapping) -> LessonInList:
    return LessonInList(**row)


@router.get("/{lesson_id}")
def open_lesson(lesson_id: uuid.UUID, engine: Database, owner: SignedInOwner) -> SavedLesson:
    with engine.connect() as connection:
        lesson = (
            connection.execute(
                select(*IN_LIST, Lesson.note).where(
                    Lesson.id == lesson_id, Lesson.account_id == owner.id
                )
            )
            .mappings()
            .one_or_none()
        )
        if lesson is None:
            raise NOT_FOUND
        minutes = connection.execute(
            select(
                LessonMinute.minute,
                LessonMinute.frames,
                LessonMinute.heads_found,
                LessonMinute.facing_front,
                LessonMinute.turned_away,
                LessonMinute.unclear,
            )
            .where(LessonMinute.lesson_id == lesson_id)
            .order_by(LessonMinute.minute)
        ).mappings()
        return SavedLesson(**lesson, minutes=[Minute(**minute) for minute in minutes])


@router.patch("/{lesson_id}")
def change_lesson(
    lesson_id: uuid.UUID, change: LessonChange, engine: Database, owner: SignedInOwner
) -> LessonInList:
    with engine.begin() as connection:
        saved = (
            connection.execute(
                update(Lesson)
                .where(Lesson.id == lesson_id, Lesson.account_id == owner.id)
                .values(title=change.title, note=change.note)
                .returning(*IN_LIST)
            )
            .mappings()
            .one_or_none()
        )
        if saved is None:
            raise NOT_FOUND
        return _in_list(saved)


@router.delete("/{lesson_id}", status_code=204)
def delete_lesson(lesson_id: uuid.UUID, engine: Database, owner: SignedInOwner) -> None:
    with engine.begin() as connection:
        gone = connection.execute(
            delete(Lesson)
            .where(Lesson.id == lesson_id, Lesson.account_id == owner.id)
            .returning(Lesson.id)
        ).one_or_none()
        if gone is None:
            raise NOT_FOUND
