"""The API. It keeps accounts and saved lessons. The class view works without it."""

import logging

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from app import accounts, lessons
from app.db import DatabaseState, check_database, make_engine
from app.guard import Guard
from app.settings import Settings

logger = logging.getLogger(__name__)


def explain(_: Request, error: Exception) -> JSONResponse:
    """Says what is wrong. The standard answer would repeat what was sent, even a password."""
    assert isinstance(error, RequestValidationError)  # noqa: S101
    if error.errors()[0]["loc"][0] == "path":
        # An address that can't be a lesson is the same as a lesson that does not exist.
        return JSONResponse({"detail": lessons.NOT_FOUND.detail}, 404)
    problems = [
        f"{'.'.join(str(part) for part in problem['loc'][1:])[:60] or 'body'}: {problem['msg']}"
        for problem in error.errors()[:3]
    ]
    return JSONResponse({"detail": "This can't be saved. " + " ".join(problems)}, 422)


def database_failed(_: Request, error: Exception) -> JSONResponse:
    # Log the kind of error only. Its text can contain what was sent.
    logger.error("Database error: %s", type(error).__name__)
    return JSONResponse({"detail": "The database is not answering. Try again in a minute."}, 503)


def create_app(settings: Settings) -> FastAPI:
    # The automatic docs pages are off, so only our own addresses exist.
    app = FastAPI(title="Thermal Facial Emotion Detection API", docs_url=None, openapi_url=None)
    app.state.site = settings.web_origin.rstrip("/") if settings.web_origin else None
    app.state.engine = engine = (
        make_engine(settings.database_url.get_secret_value()) if settings.database_url else None
    )
    app.add_middleware(Guard, site=app.state.site)
    app.add_exception_handler(RequestValidationError, explain)
    app.add_exception_handler(SQLAlchemyError, database_failed)
    app.include_router(accounts.router)
    app.include_router(lessons.router)

    # async, so it still answers when every worker thread is busy with a password.
    @app.get("/health")
    async def health() -> dict[str, str]:  # pyright: ignore[reportUnusedFunction]
        """Is the API running? Makes no outside calls. Render checks this address."""
        return {"status": "ok"}

    @app.get("/ready")
    def ready(response: Response) -> dict[str, str]:  # pyright: ignore[reportUnusedFunction]
        """Can the API use the database?"""
        state: DatabaseState = check_database(engine) if engine else "not_configured"
        if state != "ok":
            response.status_code = 503
        return {"status": "ready" if state == "ok" else "unavailable", "database": state}

    return app
