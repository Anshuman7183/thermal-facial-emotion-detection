"""The API. It has two endpoints and can't change any data."""

from fastapi import FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware

from app.db import DatabaseState, check_database, make_engine
from app.settings import Settings


def create_app(settings: Settings) -> FastAPI:
    # The automatic docs pages are off, so the two endpoints below are the only ones.
    app = FastAPI(title="Thermal Facial Emotion Detection API", docs_url=None, openapi_url=None)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.web_origin.rstrip("/")] if settings.web_origin else [],
        allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",
        allow_methods=["GET"],
    )
    engine = (
        make_engine(settings.database_url.get_secret_value()) if settings.database_url else None
    )

    @app.get("/health")
    def health() -> dict[str, str]:  # pyright: ignore[reportUnusedFunction]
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
