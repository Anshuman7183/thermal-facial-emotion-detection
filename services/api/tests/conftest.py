"""Shared test setup.

Database tests need a real Postgres. Give its address in TEST_DATABASE_URL.
Without it they are skipped on your computer, but in GitHub Actions they fail.
"""

import os
from collections.abc import Iterator

import pytest
from alembic import command
from sqlalchemy import Connection, Engine, create_engine, make_url, pool

from app.db import alembic_config


@pytest.fixture(scope="session")
def database_url() -> str:
    url = os.environ.get("TEST_DATABASE_URL")
    if not url:
        if os.environ.get("CI"):
            pytest.fail("TEST_DATABASE_URL must be set in CI")
        pytest.skip("TEST_DATABASE_URL is not set")
    # These tests drop tables, so never let them run on a real database.
    assert (make_url(url).database or "").endswith("_test"), "Use a database ending in _test"
    return url


@pytest.fixture(scope="session")
def engine(database_url: str) -> Iterator[Engine]:
    engine = create_engine(database_url, poolclass=pool.NullPool)
    yield engine
    engine.dispose()


@pytest.fixture
def migrated(database_url: str) -> str:
    """The database address, with the newest tables in place."""
    command.upgrade(alembic_config(database_url), "head")
    return database_url


@pytest.fixture
def connection(migrated: str, engine: Engine) -> Iterator[Connection]:
    """A connection whose changes are undone after the test."""
    with engine.connect() as connection:
        yield connection
        connection.rollback()
