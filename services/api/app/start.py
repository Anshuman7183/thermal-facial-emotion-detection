"""Start the API: set up logs, update the tables, then serve. Run with: python -m app.start"""

import logging

import uvicorn

from app.db import migrate
from app.logs import setup_logging
from app.main import create_app
from app.settings import Settings


def main() -> None:
    setup_logging()
    settings = Settings()
    if settings.database_url:
        migrate(settings.database_url.get_secret_value())
    else:
        logging.getLogger(__name__).warning("DATABASE_URL is not set. Starting without it.")
    # 0.0.0.0 is needed inside a container. log_config=None keeps our JSON logs.
    uvicorn.run(create_app(settings), host="0.0.0.0", port=settings.port, log_config=None)  # noqa: S104


if __name__ == "__main__":
    main()
