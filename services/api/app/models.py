"""Database tables. Lessons hold class totals only, never anything about one student."""

import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, MetaData, Text, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    metadata = MetaData(
        naming_convention={
            "pk": "pk_%(table_name)s",
            "fk": "fk_%(table_name)s_%(column_0_name)s",
            "ck": "ck_%(table_name)s_%(constraint_name)s",
            "uq": "uq_%(table_name)s_%(column_0_name)s",
            "ix": "ix_%(table_name)s_%(column_0_name)s",
        }
    )


class Account(Base):
    """A username and two hashes. There is no email address and no real name."""

    __tablename__ = "accounts"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, server_default=func.gen_random_uuid())
    username: Mapped[str] = mapped_column(Text, unique=True)
    password_hash: Mapped[str] = mapped_column(Text)
    recovery_hash: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Session(Base):
    """One signed-in browser. Only the hash of its cookie is kept."""

    __tablename__ = "sessions"

    token_hash: Mapped[str] = mapped_column(Text, primary_key=True)
    account_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("accounts.id", ondelete="CASCADE"), index=True
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Attempt(Base):
    """Counts wrong passwords and new accounts. A row is deleted when its time is over."""

    __tablename__ = "attempts"

    key_hash: Mapped[str] = mapped_column(Text, primary_key=True)
    count: Mapped[int]
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Lesson(Base):
    __tablename__ = "lessons"
    __table_args__ = (
        CheckConstraint("source IN ('sample', 'video', 'webcam')", name="known_source"),
        CheckConstraint("duration_seconds >= 0", name="duration_not_negative"),
        Index("ix_lessons_account_id_started_at", "account_id", "started_at"),
    )

    # The browser makes the ID, so saving the same lesson twice can't make two.
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    account_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("accounts.id", ondelete="CASCADE"))
    title: Mapped[str] = mapped_column(Text)
    note: Mapped[str] = mapped_column(Text)
    source: Mapped[str] = mapped_column(Text)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    duration_seconds: Mapped[int]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class LessonMinute(Base):
    """Class totals for one minute: each group added up over all the frames of that minute.

    Sums are whole numbers, so the groups always add up exactly. An average would be rounded.
    """

    __tablename__ = "lesson_minutes"
    __table_args__ = (
        CheckConstraint(
            "minute >= 0 AND heads_found >= 0 AND facing_front >= 0"
            " AND looking_down >= 0 AND turned_away >= 0 AND unclear >= 0",
            name="not_negative",
        ),
        CheckConstraint(
            "facing_front + looking_down + turned_away + unclear = heads_found",
            name="groups_add_up",
        ),
        CheckConstraint("frames > 0", name="has_frames"),
    )

    lesson_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("lessons.id", ondelete="CASCADE"), primary_key=True
    )
    minute: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    frames: Mapped[int]
    heads_found: Mapped[int]
    facing_front: Mapped[int]
    # Always 0 for now: the model for it did not pass its test. See docs/RESULTS.md.
    looking_down: Mapped[int]
    turned_away: Mapped[int]
    unclear: Mapped[int]
