"""Limits on wrong passwords and new accounts, counted in the database.

The visitor's address can be faked, so there is also a limit for each username and one for
everybody together. Keys are hashed, and a row is deleted when its time is over.
"""

from datetime import timedelta

from fastapi import HTTPException, Request
from sqlalchemy import Connection, Engine, delete, func, update
from sqlalchemy.dialects.postgresql import insert

from app.models import Attempt
from app.passwords import quick_hash

Limit = tuple[str, int, timedelta]
"""What is counted, how many are allowed, and in how much time."""

_QUARTER = timedelta(minutes=15)
_DAY = timedelta(days=1)


def visitor_address(request: Request) -> str:
    """The first address is the visitor's, unless somebody faked it."""
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    return forwarded or (request.client.host if request.client else "unknown")


def password_limits(request: Request, username: str) -> list[Limit]:
    return [
        (f"password from {visitor_address(request)}", 30, _QUARTER),
        (f"password for {username}", 10, _QUARTER),
        ("password", 300, _QUARTER),
    ]


def new_account_limits(request: Request) -> list[Limit]:
    return [
        (f"account from {visitor_address(request)}", 10, _DAY),
        ("account", 50, _DAY),
    ]


def _count_one(connection: Connection, limit: Limit) -> int | None:
    """Adds one. Gives the minutes to wait when that is too many."""
    key, allowed, time = limit
    row = insert(Attempt).values(key_hash=quick_hash(key), count=1, ends_at=func.now() + time)
    count, wait = connection.execute(
        row.on_conflict_do_update(
            index_elements=[Attempt.key_hash], set_={"count": Attempt.count + 1}
        ).returning(Attempt.count, func.extract("epoch", Attempt.ends_at - func.now()))
    ).one()
    return None if count <= allowed else int(wait // 60) + 1


def count_attempt(engine: Engine, limits: list[Limit]) -> None:
    """Counts before the work is done, so many tries at the same moment can't slip through."""
    minutes = None
    with engine.begin() as connection:
        connection.execute(delete(Attempt).where(Attempt.ends_at <= func.now()))
        for limit in limits:
            # Stop at the first limit, so one blocked visitor can't use up everybody's.
            minutes = _count_one(connection, limit)
            if minutes is not None:
                break
    if minutes is not None:
        when = "in 1 minute" if minutes == 1 else f"in {minutes} minutes"
        if minutes > 120:
            when = f"in {minutes // 60 + 1} hours"
        raise HTTPException(429, f"Too many tries. Try again {when}.")


def take_back(connection: Connection, limits: list[Limit]) -> None:
    """The password was right, so this try does not count."""
    # One by one and in the order of count_attempt, so two requests can't wait for each other.
    for key, _, _ in limits:
        connection.execute(
            update(Attempt)
            .where(Attempt.key_hash == quick_hash(key))
            .values(count=Attempt.count - 1)
        )
