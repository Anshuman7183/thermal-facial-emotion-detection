import socket

import pytest
from alembic import command
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.db import alembic_config, migrate
from app.main import create_app
from app.settings import Settings
from tests.conftest import SITE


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


def test_no_other_site_may_read_an_answer() -> None:
    for origin in (SITE, "http://localhost:5173", "https://other.example"):
        response = client().get("/health", headers={"Origin": origin})
        assert "access-control-allow-origin" not in response.headers


def test_no_answer_is_ever_cached() -> None:
    api = client()
    for response in (api.get("/health"), api.get("/ready"), api.get("/nothing"), api.post("/x")):
        assert response.headers["cache-control"] == "no-store"


def test_there_are_no_other_endpoints() -> None:
    api = client()
    for path in ("/", "/docs", "/redoc", "/openapi.json", "/accounts"):
        assert api.get(path).status_code == 404
    for path in ("/health", "/ready"):
        assert api.post(path, json={}, headers={"Origin": SITE}).status_code == 405


@pytest.mark.parametrize(
    "origin",
    [
        "",
        "null",
        "https://other.example",
        "https://thermal.example.evil.com",
        "http://thermal.example",
        "http://localhost:5173",
        SITE + "/",
    ],
)
@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("POST", "/account"),
        ("POST", "/account/sign-in"),
        ("POST", "/account/sign-out"),
        ("POST", "/account/recover"),
        ("POST", "/account/password"),
        ("POST", "/account/delete"),
        ("PUT", "/lessons/00000000-0000-4000-8000-000000000000"),
        ("PATCH", "/lessons/00000000-0000-4000-8000-000000000000"),
        ("DELETE", "/lessons/00000000-0000-4000-8000-000000000000"),
    ],
)
def test_a_change_from_another_site_is_refused(method: str, path: str, origin: str) -> None:
    headers = {"Origin": origin} if origin else {}
    response = client().request(method, path, json={}, headers=headers)
    assert response.status_code == 403
    assert response.json() == {"detail": "This request did not come from our own site."}


def test_without_a_site_only_localhost_may_change_things() -> None:
    api = TestClient(create_app(Settings(database_url=None, web_origin=None)))
    for origin, status in (
        ("http://localhost:5173", 503),  # Let in, but there is no database.
        ("http://127.0.0.1:4273", 503),
        ("http://localhost.evil.example", 403),
        ("https://thermal.example", 403),
    ):
        response = api.post(
            "/account/sign-in",
            json={"username": "teacher", "password": "x"},
            headers={"Origin": origin},
        )
        assert response.status_code == status, origin


@pytest.mark.parametrize("kind", ["text/plain", "application/x-www-form-urlencoded", ""])
def test_only_json_is_accepted(kind: str) -> None:
    response = client().post(
        "/account/sign-in", content=b"{}", headers={"Origin": SITE, "Content-Type": kind}
    )
    assert response.status_code == 415


def test_a_very_big_request_is_refused() -> None:
    response = client().post(
        "/account/sign-in", json={"username": "x" * 200_000}, headers={"Origin": SITE}
    )
    assert response.status_code == 413
