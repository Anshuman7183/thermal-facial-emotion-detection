"""Passwords, recovery codes and session cookies. Only hashes of them reach the database."""

import base64
import hashlib
import secrets
from threading import BoundedSemaphore

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import HTTPException

# OWASP's first choice for Argon2id with 19 MiB of memory, read on 30 December 2026.
_hasher = PasswordHasher(memory_cost=19_456, time_cost=2, parallelism=1)

# Each hash needs 19 MiB and most of a slow processor, so at most two run at once.
_slots = BoundedSemaphore(2)
_WAIT_FOR_SLOT = 10  # seconds


class _Slot:
    def __enter__(self) -> None:
        if not _slots.acquire(timeout=_WAIT_FOR_SLOT):
            raise HTTPException(503, "Too many people are signing in right now. Try again.")

    def __exit__(self, *_: object) -> None:
        _slots.release()


def hash_password(password: str) -> str:
    with _Slot():
        return _hasher.hash(password)


# Checked when a username does not exist, so that takes as long as a wrong password.
_NOBODY = _hasher.hash(secrets.token_urlsafe())


def password_is_right(password: str, password_hash: str | None) -> bool:
    with _Slot():
        try:
            _hasher.verify(password_hash or _NOBODY, password)
        except (VerificationError, InvalidHashError):
            return False
    return password_hash is not None


def new_session_token() -> str:
    return secrets.token_urlsafe(32)


def new_recovery_code() -> str:
    """120 random bits as six groups of four, for example 7K2M-QX4A-..."""
    text = base64.b32encode(secrets.token_bytes(15)).decode()
    return "-".join(text[i : i + 4] for i in range(0, len(text), 4))


def tidy_code(code: str) -> str:
    """People may type the code in small letters, or without the lines."""
    return "".join(code.split()).replace("-", "").upper()


def quick_hash(value: str) -> str:
    """For long random values. Nobody can guess those, so they don't need the slow Argon2id."""
    return hashlib.sha256(value.encode()).hexdigest()
