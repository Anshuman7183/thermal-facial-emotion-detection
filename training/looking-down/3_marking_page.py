"""Step 3. A page for marking the test heads by hand. It runs only on this computer.

    uv run python 3_marking_page.py

Every key press is saved right away, so marking can stop and go on later. The page never shows
what a model thinks.
"""

import io
import json
import sys
from contextlib import suppress
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock

from PIL import Image

from lib.settings import MARKS, PICTURES

PORT = 8765
ADDRESS = f"127.0.0.1:{PORT}"
PAGE = Path(__file__).with_name("marking.html")
# Another folder can be given, to try the page without touching the real marks.
FOLDER = Path(sys.argv[1]) if len(sys.argv) > 1 else MARKS
SAVED = FOLDER / "test-marks.json"

plan = json.loads((MARKS / "test-plan.json").read_text())
steps = json.loads(Path(__file__).with_name("board_steps.json").read_text())
board = {name: int(step) for step, names in steps.items() for name in names}


def item(picture: str) -> dict:
    return {"picture": picture, "board": board[picture.split("/")[1]]}


# Only what is needed for marking. Nothing here says how a head was found.
todo = {
    "heads": [
        {**item(plan["heads"][i]["picture"]), "head": plan["heads"][i]["head"][:4]}
        for i in plan["order"]
    ],
    "rooms": [{**item(room["picture"]), "boxes": room["boxes"]} for room in plan["rooms"]],
}
one_at_a_time = Lock()
allowed = {entry["picture"] for entry in todo["heads"] + todo["rooms"]}


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"  # Keeps one connection open, which is faster.

    def do_GET(self):
        # Another website can't use this server by pointing its own name at this computer.
        if self.headers.get("Host") != ADDRESS:
            return self.answer(403, "text/plain", b"")
        if self.path == "/":
            return self.answer(200, "text/html; charset=utf-8", PAGE.read_bytes())
        if self.path == "/todo":
            saved = json.loads(SAVED.read_text()) if SAVED.exists() else {"heads": [], "rooms": []}
            return self.answer(200, "application/json", json.dumps([todo, saved]).encode())
        name = self.path.removeprefix("/picture/")
        if name in allowed:
            return self.answer(200, "image/jpeg", (PICTURES / "images" / name).read_bytes())
        if self.path.startswith("/head/"):
            return self.answer(200, "image/png", self.close_up(int(self.path[6:])))
        return self.answer(404, "text/plain", b"")

    def do_POST(self):
        body = self.rfile.read(int(self.headers["Content-Length"]))
        # Browsers don't let another website send JSON here without asking first.
        json_only = self.headers.get("Content-Type") == "application/json"
        if self.headers.get("Host") != ADDRESS or self.path != "/save" or not json_only:
            return self.answer(403, "text/plain", b"")
        marks = json.loads(body)
        FOLDER.mkdir(parents=True, exist_ok=True)
        # Written under another name first, so a crash can't leave half a file.
        with one_at_a_time:
            new = SAVED.with_suffix(".new")
            new.write_text(json.dumps(marks))
            new.replace(SAVED)
        return self.answer(200, "text/plain", b"saved")

    def close_up(self, number: int) -> bytes:
        entry = todo["heads"][number]
        picture = Image.open(PICTURES / "images" / entry["picture"]).convert("RGB")
        left, top, right, bottom = entry["head"]
        left, right = left * picture.width, right * picture.width
        top, bottom = top * picture.height, bottom * picture.height
        longer = max(right - left, bottom - top)
        x, y = (left + right) / 2, (top + bottom) / 2 + 0.2 * longer
        around = tuple(round(v) for v in (x - longer, y - longer, x + longer, y + longer))
        square = picture.crop(around).resize((520, 520), Image.Resampling.BICUBIC)
        out = io.BytesIO()
        square.save(out, "PNG")
        return out.getvalue()

    def answer(self, status: int, kind: str, body: bytes):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        # The browser keeps no copy of the pictures.
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        # The browser may have moved on to the next head already.
        with suppress(ConnectionError):
            self.wfile.write(body)

    def log_message(self, *_):
        pass


print(f"Open http://{ADDRESS} in your browser. Press Ctrl+C here to stop.", flush=True)
ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
