from alembic import context
from sqlalchemy import create_engine, pool

from app.models import Base
from app.settings import Settings


def database_url() -> str:
    given: str | None = context.config.attributes.get("database_url")
    if given:
        return given
    secret = Settings().database_url
    if secret is None:
        raise RuntimeError("DATABASE_URL is not set")
    return secret.get_secret_value()


engine = create_engine(
    database_url(), poolclass=pool.NullPool, connect_args={"connect_timeout": 10}
)
with engine.connect() as connection:
    context.configure(connection=connection, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()
