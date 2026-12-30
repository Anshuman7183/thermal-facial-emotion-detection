"""Settings, read from environment variables or the .env file in the repo root."""

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file="../../.env", env_ignore_empty=True, extra="ignore")

    # SecretStr prints as ********, so the connection string can't end up in a log by accident.
    database_url: SecretStr | None = None
    # The live website, for example https://example.vercel.app. Only it may change anything.
    # Empty on your computer, where every localhost address may.
    web_origin: str | None = None
    port: int = 8010
