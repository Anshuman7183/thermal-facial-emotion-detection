"""Rules for every request, checked before anything else looks at it."""

import re

from fastapi import HTTPException
from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

READS = {"GET", "HEAD", "OPTIONS"}
LOCALHOST = re.compile(r"http://(localhost|127\.0\.0\.1)(:\d+)?")
# A lesson of 300 minutes with a long note is about 50,000 bytes.
MOST_BYTES = 100_000


class Guard:
    """A change must come from our own site, as JSON, and not be too big. No answer is cached."""

    def __init__(self, app: ASGIApp, site: str | None) -> None:
        self.app = app
        self.site = site

    def from_our_site(self, origin: str) -> bool:
        # Browsers always send the origin with a change, and a page can't fake it.
        return origin == self.site if self.site else bool(LOCALHOST.fullmatch(origin))

    def problem(self, headers: Headers) -> tuple[int, str] | None:
        if not self.from_our_site(headers.get("origin", "")):
            return 403, "This request did not come from our own site."
        if headers.get("content-type", "").split(";")[0].strip().lower() != "application/json":
            return 415, "Send JSON."
        return None

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_uncached(message: Message) -> None:
            if message["type"] == "http.response.start":
                MutableHeaders(scope=message)["Cache-Control"] = "no-store"
            await send(message)

        received = 0

        async def receive_limited() -> Message:
            nonlocal received
            message = await receive()
            received += len(message.get("body", b""))
            if received > MOST_BYTES:
                raise HTTPException(413, "That is too big to save.")
            return message

        if scope["method"] not in READS and (problem := self.problem(Headers(scope=scope))):
            status, detail = problem
            await JSONResponse({"detail": detail}, status)(scope, receive, send_uncached)
            return
        await self.app(scope, receive_limited, send_uncached)
