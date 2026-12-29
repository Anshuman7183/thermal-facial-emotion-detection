import socket

import pytest
from alembic import command
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.db import alembic_config, migrate
from app.main import create_app
from app.settings import Settings

SITE = "https://thermal.example"


def client(database_url: str | None = None) -> TestClient:
    secret = SecretStr(database_url) if database_url else None
    return TestClient(create_app(Settings(database_url=secret, web_origin=SITE + "/")))


@pytest.fixture
def dead_database_url() -> str:
    """An address where nothing is listening, with made-up login details."""
    with socket.socket() as free:
        free.bind(("127.0.0.1", 0))
        port = free.getsockname()[1]
    return f"postgresql://secretuser:secretpassword@127.0.0.1:{port}/secretdb"


def test_health_answers_without_a_database(dead_database_url: str) -> None:
    for url in (None, dead_database_url):
        response = client(url).get("/health")
        assert response.status_code == 200
        assert response.json() == {"status": "ok"}


def test_ready_without_a_database_address() -> None:
    response = client().get("/ready")
    assert response.status_code == 503
    assert response.json() == {"status": "unavailable", "database": "not_configured"}


def test_ready_hides_connection_details(
    dead_database_url: str, caplog: pytest.LogCaptureFixture
) -> None:
    response = client(dead_database_url).get("/ready")
    assert response.status_code == 503
    assert response.json() == {"status": "unavailable", "database": "unreachable"}
    assert "OperationalError" in caplog.text
    for text in (response.text, caplog.text):
        assert "secret" not in text
        assert "127.0.0.1" not in text


def test_start_carries_on_when_the_database_is_down(
    dead_database_url: str, caplog: pytest.LogCaptureFixture
) -> None:
    migrate(dead_database_url)
    assert "Starting without the database" in caplog.text
    assert "secret" not in caplog.text


def test_ready_with_a_working_database(migrated: str) -> None:
    response = client(migrated).get("/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ready", "database": "ok"}


def test_ready_shows_missing_tables_until_migrated(database_url: str) -> None:
    command.downgrade(alembic_config(database_url), "base")
    api = client(database_url)
    assert api.get("/ready").json() == {"status": "unavailable", "database": "needs_migration"}
    migrate(database_url)
    assert api.get("/ready").status_code == 200


@pytest.mark.parametrize("origin", [SITE, "http://localhost:5173", "http://127.0.0.1:4173"])
def test_cors_allows_our_site_and_localhost(origin: str) -> None:
    response = client().get("/health", headers={"Origin": origin})
    assert response.headers["access-control-allow-origin"] == origin


@pytest.mark.parametrize(
    "origin",
    ["https://other.example", "http://localhost.evil.example", "https://thermal.example.evil.com"],
)
def test_cors_refuses_other_sites(origin: str) -> None:
    response = client().get("/health", headers={"Origin": origin})
    assert "access-control-allow-origin" not in response.headers


def test_there_are_no_other_endpoints() -> None:
    api = client()
    for path in ("/", "/docs", "/redoc", "/openapi.json", "/lessons"):
        assert api.get(path).status_code == 404
    for path in ("/health", "/ready"):
        assert api.post(path).status_code == 405
