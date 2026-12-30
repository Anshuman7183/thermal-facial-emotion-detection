"""Database connection, readiness check and migrations."""

import logging
from pathlib import Path
from typing import Literal

from alembic import command
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import Engine, create_engine, text
from sqlalchemy.exc import SQLAlchemyError

logger = logging.getLogger(__name__)

DatabaseState = Literal["ok", "unreachable", "needs_migration", "not_configured"]


def make_engine(url: str) -> Engine:
    return create_engine(
        url,
        # Neon closes connections when it sleeps, so test each one before using it.
        pool_pre_ping=True,
        pool_size=2,
        max_overflow=0,
        pool_timeout=3,
        # Error texts must never hold a note or a hash.
        hide_parameters=True,
        connect_args={"connect_timeout": 5},
    )


def alembic_config(url: str) -> Config:
    config = Config(Path(__file__).parent.parent / "alembic.ini")
    config.attributes["database_url"] = url
    return config


def check_database(engine: Engine) -> DatabaseState:
    """Check that the database answers and has the newest tables."""
    newest = ScriptDirectory.from_config(alembic_config("")).get_current_head()
    try:
        with engine.connect() as connection:
            connection.execute(text("SET LOCAL statement_timeout = '3s'"))
            current = MigrationContext.configure(connection).get_current_revision()
    except SQLAlchemyError as error:
        # Log the kind of error only. Its text can contain the host and user name.
        logger.warning("Database check failed: %s", type(error).__name__)
        return "unreachable"
    return "ok" if current == newest else "needs_migration"


def migrate(url: str) -> None:
    """Bring the tables up to date. If the database can't be reached, log it and carry on.

    A migration that is itself broken still raises, so Render cancels that deploy.
    """
    engine = make_engine(url)
    state = check_database(engine)
    engine.dispose()
    if state == "unreachable":
        logger.error("Starting without the database. Migrations did not run.")
    elif state == "needs_migration":
        command.upgrade(alembic_config(url), "head")
        logger.info("Migrations finished.")
