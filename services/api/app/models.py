"""Database tables. They hold class totals only, never anything about one student."""

import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, MetaData, Text, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    metadata = MetaData(
        naming_convention={
            "pk": "pk_%(table_name)s",
            "fk": "fk_%(table_name)s_%(column_0_name)s",
            "ck": "ck_%(table_name)s_%(constraint_name)s",
        }
    )


class Lesson(Base):
    __tablename__ = "lessons"
    __table_args__ = (
        CheckConstraint("source IN ('sample', 'video', 'webcam')", name="known_source"),
        CheckConstraint("duration_seconds >= 0", name="duration_not_negative"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, server_default=func.gen_random_uuid())
    title: Mapped[str] = mapped_column(Text)
    source: Mapped[str] = mapped_column(Text)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    duration_seconds: Mapped[int]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class LessonMinute(Base):
    """Class totals for one minute. The primary key allows one row per lesson and minute."""

    __tablename__ = "lesson_minutes"
    __table_args__ = (
        CheckConstraint(
            "minute >= 0 AND faces_found >= 0 AND facing_front >= 0"
            " AND looking_down >= 0 AND turned_away >= 0 AND unclear >= 0",
            name="not_negative",
        ),
        CheckConstraint(
            "facing_front + looking_down + turned_away + unclear = faces_found",
            name="groups_add_up",
        ),
    )

    lesson_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("lessons.id", ondelete="CASCADE"), primary_key=True
    )
    minute: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    faces_found: Mapped[int]
    facing_front: Mapped[int]
    looking_down: Mapped[int]
    turned_away: Mapped[int]
    unclear: Mapped[int]
