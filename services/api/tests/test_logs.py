import json
import logging
import sys

from app.logs import JsonFormatter


def test_a_log_line_is_json_and_leaves_out_the_error_text() -> None:
    try:
        raise ValueError("postgresql://user:password@host/db")
    except ValueError:
        record = logging.LogRecord(
            "app", logging.ERROR, __file__, 1, "Failed: %s", ("x",), sys.exc_info()
        )
    line = JsonFormatter().format(record)
    entry = json.loads(line)
    assert entry["level"] == "ERROR"
    assert entry["message"] == "Failed: x"
    assert entry["error"] == "ValueError"
    assert "password" not in line
