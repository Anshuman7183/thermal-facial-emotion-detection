"""Sign-up, sign-in, limits and recovery, on a real Postgres."""

import logging
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import pytest
from argon2 import extract_parameters
from fastapi.testclient import TestClient
from httpx2 import Response
from pydantic import SecretStr
from sqlalchemy import Engine, func, insert, select, text, update

from app import accounts, attempts, passwords
from app.main import create_app
from app.models import Account, Attempt, Lesson, LessonMinute, Session
from app.settings import Settings
from tests.test_lessons import save

PASSWORD = "correct horse battery"
OTHER = "another long password"
COOKIE = "__Host-session"

Browsers = Callable[[], TestClient]


def sign_up(api: TestClient, username: str = "teacher", password: str = PASSWORD) -> str:
    response = api.post("/account", json={"username": username, "password": password})
    assert response.status_code == 201, response.text
    return response.json()["recovery_code"]


def sign_in(api: TestClient, username: str = "teacher", password: str = PASSWORD) -> Response:
    return api.post("/account/sign-in", json={"username": username, "password": password})


def who(api: TestClient) -> str | None:
    return api.get("/account").json()["username"]


def test_sign_up_signs_in_with_a_safe_cookie(api: TestClient) -> None:
    assert who(api) is None
    response = api.post("/account", json={"username": " Teacher.1 ", "password": PASSWORD})
    assert response.status_code == 201
    assert response.json()["username"] == "teacher.1"
    name, *rules = response.headers["set-cookie"].split("; ")
    assert name.startswith(f"{COOKIE}=")
    assert {rule.lower() for rule in rules} == {
        "httponly",
        "secure",
        "samesite=lax",
        "path=/",
        "max-age=604800",
    }
    assert who(api) == "teacher.1"


def test_the_database_holds_only_hashes(api: TestClient, engine: Engine) -> None:
    code = sign_up(api)
    token = api.cookies[COOKIE]
    with engine.connect() as connection:
        account = connection.execute(select(Account.__table__)).mappings().one()
        session = connection.execute(select(Session.__table__)).mappings().one()
        tries = connection.execute(select(Attempt.key_hash)).scalars().all()
    stored = f"{dict(account)} {dict(session)} {tries}"
    for secret in (PASSWORD, code, code.replace("-", ""), token, "testclient"):
        assert secret not in stored
    settings = extract_parameters(account["password_hash"])
    assert (settings.type.name, settings.memory_cost, settings.time_cost, settings.parallelism) == (
        "ID",
        19_456,
        2,
        1,
    )


@pytest.mark.parametrize(
    ("username", "password"),
    [
        ("ab", PASSWORD),
        ("a" * 31, PASSWORD),
        ("teacher@school.example", PASSWORD),
        ("two words", PASSWORD),
        ("teacher", "eleven char"),
        ("teacher", "x" * 129),
        ("teacher", "\ud800" * 12),
        ("teacher", 123456789012),
        ("teacher", None),
    ],
)
def test_a_bad_username_or_password_is_refused_and_not_repeated(
    api: TestClient, username: str, password: Any
) -> None:
    body = b'{"username": "%s", "password": "%s"}' % (username.encode(), b"\\ud800" * 12)
    response = (
        api.post("/account", content=body, headers={"Content-Type": "application/json"})
        if isinstance(password, str) and "\ud800" in password
        else api.post("/account", json={"username": username, "password": password})
    )
    assert response.status_code == 422
    assert isinstance(response.json()["detail"], str)
    assert password is None or str(password) not in response.json()["detail"]


def test_passwords_of_12_and_128_characters_work(site_api: Browsers) -> None:
    for name, password in (("short", "é" * 12), ("long", "x" * 128)):
        sign_up(site_api(), name, password)
        assert sign_in(site_api(), name, password).status_code == 200


def test_a_username_is_used_once(site_api: Browsers) -> None:
    sign_up(site_api())
    response = site_api().post("/account", json={"username": "TEACHER", "password": OTHER})
    assert response.status_code == 409
    assert "taken" in response.json()["detail"]


def test_a_wrong_username_and_a_wrong_password_look_the_same(
    site_api: Browsers, monkeypatch: pytest.MonkeyPatch
) -> None:
    sign_up(site_api())
    checked: list[str] = []
    real = passwords._hasher.verify  # pyright: ignore[reportPrivateUsage]

    class Watch:
        def verify(self, stored: str, given: str) -> bool:
            checked.append(stored[:31])
            return real(stored, given)

    monkeypatch.setattr(passwords, "_hasher", Watch())
    wrong_password = sign_in(site_api(), "teacher", "wrong password")
    wrong_username = sign_in(site_api(), "nobody", "wrong password")
    assert wrong_password.status_code == wrong_username.status_code == 403
    assert wrong_password.json() == wrong_username.json()
    assert "set-cookie" not in wrong_password.headers
    # Both ran one check with the same settings, so they take about the same time.
    assert len(checked) == 2
    assert checked[0] == checked[1]


def test_ten_wrong_passwords_block_the_username_for_a_while(
    site_api: Browsers, engine: Engine
) -> None:
    sign_up(site_api())
    for _ in range(10):
        assert sign_in(site_api(), password="wrong password").status_code == 403
    # Even the right password has to wait now, and another username does not.
    blocked = sign_in(site_api())
    assert blocked.status_code == 429
    assert blocked.json()["detail"] == "Too many tries. Try again in 15 minutes."
    assert sign_in(site_api(), "nobody", "wrong password").status_code == 403
    with engine.begin() as connection:
        connection.execute(update(Attempt).values(ends_at=func.now()))
    assert sign_in(site_api()).status_code == 200


def test_right_passwords_do_not_count(site_api: Browsers) -> None:
    sign_up(site_api())
    for _ in range(12):
        assert sign_in(site_api()).status_code == 200


def test_one_address_is_blocked_after_thirty_wrong_passwords(site_api: Browsers) -> None:
    def attempt(number: int, address: str) -> int:
        api = site_api()
        api.headers["X-Forwarded-For"] = f"{address}, 10.0.0.1"
        return sign_in(api, f"user{number}", "wrong password").status_code

    assert [attempt(n, "203.0.113.1") for n in range(31)] == [403] * 30 + [429]
    assert attempt(99, "203.0.113.2") == 403


def test_a_faked_address_does_not_get_around_the_other_limits(
    site_api: Browsers, monkeypatch: pytest.MonkeyPatch
) -> None:
    def attempt(number: int, username: str) -> int:
        api = site_api()
        api.headers["X-Forwarded-For"] = f"198.51.100.{number}"
        return sign_in(api, username, "wrong password").status_code

    assert [attempt(n, "teacher") for n in range(11)] == [403] * 10 + [429]

    real = attempts.password_limits
    monkeypatch.setattr(
        accounts,
        "password_limits",
        lambda *given: [*real(*given)[:2], ("password", 15, attempts._QUARTER)],  # pyright: ignore
    )
    assert [attempt(n, f"user{n}") for n in range(50, 56)] == [403] * 5 + [429]


def test_tries_at_the_same_moment_all_count(site_api: Browsers) -> None:
    sign_up(site_api())

    def attempt(api: TestClient) -> int:
        return sign_in(api, password="wrong password").status_code

    with ThreadPoolExecutor(16) as pool:
        answers = list(pool.map(attempt, [site_api() for _ in range(16)]))
    assert answers.count(403) <= 10
    assert set(answers) <= {403, 429, 503}


def test_new_accounts_are_limited(site_api: Browsers) -> None:
    for number in range(10):
        sign_up(site_api(), f"user{number}")
    response = site_api().post("/account", json={"username": "onemore", "password": PASSWORD})
    assert response.status_code == 429
    assert "hours" in response.json()["detail"]


def test_there_are_at_most_200_accounts(site_api: Browsers, engine: Engine) -> None:
    with engine.begin() as connection:
        connection.execute(
            insert(Account),
            [{"username": f"u{n}", "password_hash": "x", "recovery_hash": "x"} for n in range(199)],
        )
    sign_up(site_api())
    response = site_api().post("/account", json={"username": "onemore", "password": PASSWORD})
    assert response.status_code == 409
    assert "200 accounts" in response.json()["detail"]


def test_a_session_ends_after_seven_days(api: TestClient, engine: Engine) -> None:
    sign_up(api)
    with engine.begin() as connection:
        days = connection.execute(
            select(func.extract("epoch", Session.expires_at - func.now()) / 86_400)
        ).scalar_one()
        assert 6.99 < days <= 7
        connection.execute(update(Session).values(expires_at=func.now()))
    assert who(api) is None
    response = api.get("/lessons")
    assert response.status_code == 401
    assert "Sign in" in response.json()["detail"]


def test_a_made_up_cookie_is_nobody(api: TestClient, engine: Engine) -> None:
    sign_up(api)
    with engine.connect() as connection:
        stored = connection.execute(select(Session.token_hash)).scalar_one()
    for value in ("x", stored):
        api.cookies.clear()
        api.cookies.set(COOKIE, value)
        assert who(api) is None


def test_sign_out_ends_only_this_browser(site_api: Browsers) -> None:
    first, second = site_api(), site_api()
    sign_up(first)
    sign_in(second)
    old_cookie = first.cookies[COOKIE]
    assert first.post("/account/sign-out", json={}).status_code == 204
    assert COOKIE not in first.cookies
    first.cookies.set(COOKIE, old_cookie)
    assert who(first) is None
    assert who(second) == "teacher"


def test_an_account_has_at_most_ten_sessions(site_api: Browsers, engine: Engine) -> None:
    first, last = site_api(), site_api()
    sign_up(first)
    for api in [site_api() for _ in range(10)] + [last]:
        sign_in(api)
    with engine.connect() as connection:
        assert connection.execute(select(func.count()).select_from(Session)).scalar_one() == 10
    assert who(first) is None
    assert who(last) == "teacher"


def test_the_recovery_code_sets_a_new_password_once(site_api: Browsers) -> None:
    old, new = site_api(), site_api()
    code = sign_up(old)
    form = {
        "username": "teacher",
        "recovery_code": code.lower().replace("-", " "),
        "new_password": OTHER,
    }
    response = new.post("/account/recover", json=form)
    assert response.status_code == 200
    assert who(new) == "teacher"
    assert who(old) is None
    assert sign_in(site_api()).status_code == 403
    assert sign_in(site_api(), password=OTHER).status_code == 200

    again = site_api().post("/account/recover", json=form)
    assert again.status_code == 403
    new_code = response.json()["recovery_code"]
    assert new_code != code
    form |= {"recovery_code": new_code, "new_password": PASSWORD}
    assert site_api().post("/account/recover", json=form).status_code == 200


def test_a_wrong_recovery_code_is_limited_and_tells_nothing(site_api: Browsers) -> None:
    code = sign_up(site_api())

    def attempt(username: str, given: str) -> Response:
        form = {"username": username, "recovery_code": given, "new_password": OTHER}
        return site_api().post("/account/recover", json=form)

    assert attempt("teacher", "AAAA").json() == attempt("nobody", code).json()
    for _ in range(9):
        assert attempt("teacher", "AAAA").status_code == 403
    assert attempt("teacher", code).status_code == 429


def test_one_code_cannot_be_used_twice_at_the_same_moment(site_api: Browsers) -> None:
    code = sign_up(site_api())
    form = {"username": "teacher", "recovery_code": code, "new_password": OTHER}

    def attempt(api: TestClient) -> int:
        return api.post("/account/recover", json=form).status_code

    with ThreadPoolExecutor(4) as pool:
        answers = list(pool.map(attempt, [site_api() for _ in range(4)]))
    assert answers.count(200) == 1


def test_change_password(site_api: Browsers) -> None:
    here, elsewhere = site_api(), site_api()
    old_code = sign_up(here)
    sign_in(elsewhere)
    wrong = here.post("/account/password", json={"password": OTHER, "new_password": OTHER})
    assert wrong.status_code == 403
    assert who(elsewhere) == "teacher"

    right = here.post("/account/password", json={"password": PASSWORD, "new_password": OTHER})
    assert right.status_code == 200
    assert right.json()["recovery_code"] != old_code
    assert who(here) == "teacher"
    assert who(elsewhere) is None
    assert sign_in(site_api()).status_code == 403
    assert sign_in(site_api(), password=OTHER).status_code == 200


def test_delete_account_deletes_everything_in_it(site_api: Browsers, engine: Engine) -> None:
    api, neighbour = site_api(), site_api()
    sign_up(api)
    sign_up(neighbour, "neighbour")
    save(api)
    kept = save(neighbour)
    assert api.post("/account/delete", json={"password": OTHER}).status_code == 403
    assert api.post("/account/delete", json={"password": PASSWORD}).status_code == 204
    assert who(api) is None
    with engine.connect() as connection:
        assert connection.execute(select(Account.username)).scalars().all() == ["neighbour"]
        assert connection.execute(select(func.count()).select_from(Session)).scalar_one() == 1
        assert [str(i) for i in connection.execute(select(Lesson.id)).scalars()] == [kept]
        assert {str(i) for i in connection.execute(select(LessonMinute.lesson_id)).scalars()} == {
            kept
        }
    assert sign_in(site_api()).status_code == 403


def test_password_and_delete_need_a_sign_in(api: TestClient) -> None:
    form = {"password": PASSWORD, "new_password": OTHER}
    assert api.post("/account/password", json=form).status_code == 401
    assert api.post("/account/delete", json={"password": PASSWORD}).status_code == 401


def test_on_localhost_the_cookie_works_without_https(migrated: str, engine: Engine) -> None:
    with engine.begin() as connection:
        connection.execute(text("DELETE FROM accounts"))
        connection.execute(text("DELETE FROM attempts"))
    app = create_app(Settings(database_url=SecretStr(migrated), web_origin=None))
    api = TestClient(
        app, base_url="http://localhost:5173", headers={"Origin": "http://localhost:5173"}
    )
    response = api.post("/account", json={"username": "teacher", "password": PASSWORD})
    cookie = response.headers["set-cookie"].lower()
    assert cookie.startswith("session=")
    assert "httponly" in cookie
    assert "secure" not in cookie
    assert who(api) == "teacher"


def test_nothing_secret_is_logged(api: TestClient, caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.DEBUG)
    code = sign_up(api)
    token = api.cookies[COOKIE]
    save(api, note="A private note")
    sign_in(api, password="a wrong secret")
    api.post("/account", json={"username": "teacher2", "password": "short-secret"[:11]})
    api.post(
        "/account/recover",
        json={"username": "teacher", "recovery_code": code, "new_password": OTHER},
    )
    assert caplog.text
    for secret in (PASSWORD, OTHER, "a wrong secret", "short-secre", code, token, "private note"):
        assert secret not in caplog.text


def test_a_database_that_stops_gives_a_clear_answer(
    api: TestClient, engine: Engine, caplog: pytest.LogCaptureFixture
) -> None:
    sign_up(api)
    with engine.begin() as connection:
        connection.execute(text("ALTER TABLE lessons RENAME TO lessons_away"))
    try:
        response = api.get("/lessons")
    finally:
        with engine.begin() as connection:
            connection.execute(text("ALTER TABLE lessons_away RENAME TO lessons"))
    assert response.status_code == 503
    assert response.json()["detail"] == "The database is not answering. Try again in a minute."
    assert "ProgrammingError" in caplog.text
