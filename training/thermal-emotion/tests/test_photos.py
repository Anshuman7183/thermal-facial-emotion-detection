"""The reader of the .pt file. Needs PyTorch, so it runs only where the model is trained."""

import io
import os
import pickle

import pytest

pytest.importorskip("torch")
pytest.importorskip("timm")

from lib.photos import NumbersOnly, Shell, read_numbers


class Bad:
    def __reduce__(self):
        return os.system, ("exit 1",)


def test_code_in_the_file_does_not_run() -> None:
    result = NumbersOnly(io.BytesIO(pickle.dumps(Bad()))).load()
    assert isinstance(result, Shell)


def test_another_file_is_refused(tmp_path) -> None:
    other = tmp_path / "other.pt"
    other.write_bytes(b"not the network")
    with pytest.raises(ValueError, match="not the file"):
        read_numbers(other)
