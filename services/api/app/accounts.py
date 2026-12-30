"""Sign-up, sign-in and everything else about an account."""

import uuid
from datetime import timedelta
from typing import Annotated, NamedTuple

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import AfterValidator, BaseModel, ConfigDict, SecretStr, StringConstraints
from pydantic import Field as Rule
from sqlalchemy import Connection, Engine, delete, func, select, text, update
from sqlalchemy.dialects.postgresql import insert

from app.attempts import count_attempt, new_account_limits, password_limits, take_back
from app.models import Account, Session
from app.passwords import (
    hash_password,
    new_recovery_code,
    new_session_token,
    password_is_right,
    quick_hash,
    tidy_code,
)

MOST_ACCOUNTS = 200
MOST_SESSIONS = 10
SESSION_TIME = timedelta(days=7)

WRONG_PASSWORD = "The username or the password is wrong."  # noqa: S105
WRONG_CODE = "The username or the recovery code is wrong."

Username = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        to_lower=True,
        min_length=3,
        max_length=30,
        pattern=r"^[A-Za-z0-9._-]+$",
    ),
]


def _can_be_stored(password: SecretStr) -> SecretStr:
    # Half a character, which JSON allows, can't be turned into bytes.
    password.get_secret_value().encode()
    return password


# SecretStr prints as ********, so a password can't end up in a log by accident.
NewPassword = Annotated[
    SecretStr, Rule(min_length=12, max_length=128), AfterValidator(_can_be_stored)
]
# Any length up to the limit, so a short wrong password is just wrong.
GivenPassword = Annotated[
    SecretStr, Rule(min_length=1, max_length=128), AfterValidator(_can_be_stored)
]
GivenCode = Annotated[SecretStr, Rule(max_length=60), AfterValidator(_can_be_stored)]


class Form(BaseModel):
    """Refuses every field that is not listed."""

    model_config = ConfigDict(extra="forbid")


class SignUp(Form):
    username: Username
    password: NewPassword


class SignIn(Form):
    username: Username
    password: GivenPassword


class Recover(Form):
    username: Username
    recovery_code: GivenCode
    new_password: NewPassword


class ChangePassword(Form):
    password: GivenPassword
    new_password: NewPassword


class DeleteAccount(Form):
    password: GivenPassword


class SignedIn(BaseModel):
    username: str | None


class NewCode(BaseModel):
    """Every new password comes with a new recovery code, which is shown once."""

    username: str
    recovery_code: str


class Owner(NamedTuple):
    id: uuid.UUID
    username: str


def get_engine(request: Request) -> Engine:
    engine: Engine | None = request.app.state.engine
    if engine is None:
        raise HTTPException(503, "The database is not set up.")
    return engine


Database = Annotated[Engine, Depends(get_engine)]


def cookie_name(request: Request) -> str:
    # Only the browser's own site can set or read a __Host- cookie, and only over HTTPS.
    return "__Host-session" if request.app.state.site else "session"


def find_owner(request: Request, engine: Database) -> Owner | None:
    token = request.cookies.get(cookie_name(request))
    if not token:
        return None
    with engine.connect() as connection:
        row = connection.execute(
            select(Account.id, Account.username)
            .join(Session, Session.account_id == Account.id)
            .where(Session.token_hash == quick_hash(token), Session.expires_at > func.now())
        ).one_or_none()
    return Owner(*row) if row else None


def need_owner(owner: Annotated[Owner | None, Depends(find_owner)]) -> Owner:
    if owner is None:
        raise HTTPException(401, "Sign in first. A sign-in ends after 7 days.")
    return owner


SignedInOwner = Annotated[Owner, Depends(need_owner)]


def start_session(
    connection: Connection, request: Request, response: Response, account_id: uuid.UUID
) -> None:
    token = new_session_token()
    connection.execute(delete(Session).where(Session.expires_at <= func.now()))
    newest = (
        select(Session.token_hash)
        .where(Session.account_id == account_id)
        .order_by(Session.expires_at.desc())
        .limit(MOST_SESSIONS - 1)
    )
    connection.execute(
        delete(Session).where(Session.account_id == account_id, Session.token_hash.not_in(newest))
    )
    connection.execute(
        insert(Session).values(
            token_hash=quick_hash(token),
            account_id=account_id,
            expires_at=func.now() + SESSION_TIME,
        )
    )
    response.set_cookie(
        cookie_name(request),
        token,
        max_age=int(SESSION_TIME.total_seconds()),
        path="/",
        secure=bool(request.app.state.site),
        httponly=True,
        samesite="lax",
    )


def forget_cookie(request: Request, response: Response) -> None:
    response.delete_cookie(
        cookie_name(request),
        path="/",
        secure=bool(request.app.state.site),
        httponly=True,
        samesite="lax",
    )


def set_password(
    connection: Connection, account_id: uuid.UUID, password_hash: str, code: str
) -> None:
    """Also ends every session of the account."""
    connection.execute(
        update(Account)
        .where(Account.id == account_id)
        .values(password_hash=password_hash, recovery_hash=quick_hash(tidy_code(code)))
    )
    connection.execute(delete(Session).where(Session.account_id == account_id))


def check_password(request: Request, engine: Engine, username: str, password: SecretStr) -> Owner:
    """The database is free while the password is checked, because that is slow."""
    limits = password_limits(request, username)
    count_attempt(engine, limits)
    with engine.connect() as connection:
        account = connection.execute(
            select(Account.id, Account.password_hash).where(Account.username == username)
        ).one_or_none()
    right = password_is_right(
        password.get_secret_value(), account.password_hash if account else None
    )
    if not account or not right:
        raise HTTPException(403, WRONG_PASSWORD)
    with engine.begin() as connection:
        take_back(connection, limits)
    return Owner(account.id, username)


router = APIRouter(prefix="/account")


@router.get("")
def who_is_signed_in(owner: Annotated[Owner | None, Depends(find_owner)]) -> SignedIn:
    return SignedIn(username=owner.username if owner else None)


@router.post("", status_code=201)
def sign_up(form: SignUp, request: Request, response: Response, engine: Database) -> NewCode:
    count_attempt(engine, new_account_limits(request))
    taken = HTTPException(409, "This username is taken. Choose another one.")
    with engine.connect() as connection:
        if connection.execute(
            select(Account.id).where(Account.username == form.username)
        ).one_or_none():
            raise taken
    password_hash = hash_password(form.password.get_secret_value())
    code = new_recovery_code()
    with engine.begin() as connection:
        # One sign-up at a time, so the number of accounts can't pass the limit.
        connection.execute(text("SELECT pg_advisory_xact_lock(1)"))
        if connection.execute(select(func.count()).select_from(Account)).scalar_one() >= (
            MOST_ACCOUNTS
        ):
            raise HTTPException(409, "This demo is full: it can hold 200 accounts.")
        account_id = connection.execute(
            insert(Account)
            .values(
                username=form.username,
                password_hash=password_hash,
                recovery_hash=quick_hash(tidy_code(code)),
            )
            .on_conflict_do_nothing()
            .returning(Account.id)
        ).scalar_one_or_none()
        if account_id is None:
            raise taken
        start_session(connection, request, response, account_id)
    return NewCode(username=form.username, recovery_code=code)


@router.post("/sign-in")
def sign_in(form: SignIn, request: Request, response: Response, engine: Database) -> SignedIn:
    owner = check_password(request, engine, form.username, form.password)
    with engine.begin() as connection:
        start_session(connection, request, response, owner.id)
    return SignedIn(username=owner.username)


@router.post("/sign-out", status_code=204)
def sign_out(request: Request, response: Response, engine: Database) -> None:
    token = request.cookies.get(cookie_name(request))
    if token:
        with engine.begin() as connection:
            connection.execute(delete(Session).where(Session.token_hash == quick_hash(token)))
    forget_cookie(request, response)


@router.post("/recover")
def recover(form: Recover, request: Request, response: Response, engine: Database) -> NewCode:
    """The recovery code works once, because it is replaced together with the password."""
    limits = password_limits(request, form.username)
    count_attempt(engine, limits)
    given = quick_hash(tidy_code(form.recovery_code.get_secret_value()))
    is_right = (Account.username == form.username) & (Account.recovery_hash == given)
    with engine.connect() as connection:
        if not connection.execute(select(Account.id).where(is_right)).one_or_none():
            raise HTTPException(403, WRONG_CODE)
    password_hash = hash_password(form.new_password.get_secret_value())
    code = new_recovery_code()
    with engine.begin() as connection:
        # Checked again under a lock, so one code can't be used twice at the same moment.
        account_id = connection.execute(
            select(Account.id).where(is_right).with_for_update()
        ).scalar_one_or_none()
        if account_id is None:
            raise HTTPException(403, WRONG_CODE)
        set_password(connection, account_id, password_hash, code)
        take_back(connection, limits)
        start_session(connection, request, response, account_id)
    return NewCode(username=form.username, recovery_code=code)


@router.post("/password")
def change_password(
    form: ChangePassword,
    request: Request,
    response: Response,
    engine: Database,
    owner: SignedInOwner,
) -> NewCode:
    check_password(request, engine, owner.username, form.password)
    password_hash = hash_password(form.new_password.get_secret_value())
    code = new_recovery_code()
    with engine.begin() as connection:
        set_password(connection, owner.id, password_hash, code)
        start_session(connection, request, response, owner.id)
    return NewCode(username=owner.username, recovery_code=code)


@router.post("/delete", status_code=204)
def delete_account(
    form: DeleteAccount,
    request: Request,
    response: Response,
    engine: Database,
    owner: SignedInOwner,
) -> None:
    """The database deletes the sessions, lessons and minutes together with the account."""
    check_password(request, engine, owner.username, form.password)
    with engine.begin() as connection:
        connection.execute(delete(Account).where(Account.id == owner.id))
    forget_cookie(request, response)
