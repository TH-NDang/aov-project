"""Turns the one file VoxCPM2 is fetched as into the files dub/voxcpm.py runs on.

The file is in the format of llama.cpp (GGUF), with most of its numbers in eight bits. ONNX Runtime wants the same
numbers in another order. What each number is for stands in `voxcpm.zip`: the graphs of the model without their numbers,
and a list of which tensor goes where, both made by `tools/voxcpm_graphs.py`. The two big language models go down to
four bits on the way, which halves the memory they need and is hardly heard."""

import json
import struct
import zipfile
from collections.abc import Callable
from functools import lru_cache
from pathlib import Path
from typing import BinaryIO

import numpy as np

GRAPHS = Path(__file__).with_name("voxcpm.zip")
BLOCK = 32
"""Numbers that share one scale in the file, and in four bits."""
WIDE = 128
"""Numbers that share one scale in eight bits here."""
WORDS = "tslm.token_embd.weight"
PLACES = 4096
"""The longest a line may get, with the recording it follows."""

_NUMBERS = {0: "B", 1: "b", 2: "H", 3: "h", 4: "I", 5: "i", 6: "f", 7: "?", 10: "Q", 11: "q", 12: "d"}
_FLOAT, _HALF, _EIGHT_BITS = 0, 1, 8


class Source:
    """The tensors of a GGUF file, read when they are asked for."""

    def __init__(self, file: BinaryIO):
        self._file = file
        if file.read(4) != b"GGUF":
            raise ValueError(f"{file.name} is not a GGUF file")
        self._number("I")
        tensors, facts = self._number("Q"), self._number("Q")
        self.facts = {self._text(): self._value(self._number("I")) for _ in range(facts)}
        self.tensors: dict[str, tuple[tuple[int, ...], int, int]] = {}
        for _ in range(tensors):
            name = self._text()
            shape = tuple(self._number("Q") for _ in range(self._number("I")))
            self.tensors[name] = shape[::-1], self._number("I"), self._number("Q")
        step = self.facts.get("general.alignment", 32)
        self._start = -(-file.tell() // step) * step

    def _number(self, kind: str) -> int:
        return struct.unpack(f"<{kind}", self._file.read(struct.calcsize(f"<{kind}")))[0]

    def _text(self) -> str:
        return self._file.read(self._number("Q")).decode()

    def _value(self, kind: int) -> object:
        if kind == 8:
            return self._text()
        if kind == 9:
            kind, size = self._number("I"), self._number("Q")
            return [self._value(kind) for _ in range(size)]
        return self._number(_NUMBERS[kind])

    def shape(self, name: str) -> tuple[int, ...]:
        return self.tensors[name][0]

    def blocks(self, name: str) -> tuple[np.ndarray, np.ndarray]:
        """The scale of every block, and its numbers in eight bits."""
        shape, kind, at = self.tensors[name]
        if kind != _EIGHT_BITS:
            raise ValueError(f"{name} is not in eight bits")
        block = np.dtype([("scale", "<f2"), ("numbers", "i1", BLOCK)])
        found = self._read(block, int(np.prod(shape)) // BLOCK, at)
        return found["scale"].astype(np.float32), found["numbers"]

    def plain(self, name: str) -> np.ndarray:
        shape, kind, at = self.tensors[name]
        if kind == _EIGHT_BITS:
            scales, numbers = self.blocks(name)
            return (numbers * scales[:, None]).reshape(shape)
        size = {_FLOAT: np.float32, _HALF: np.float16}[kind]
        return self._read(size, int(np.prod(shape)), at).reshape(shape).astype(np.float32)

    def _read(self, kind: type | np.dtype, count: int, at: int) -> np.ndarray:
        self._file.seek(self._start + at)
        return np.frombuffer(self._file.read(count * np.dtype(kind).itemsize), kind)


class Maker:
    """What the list in `voxcpm.zip` can ask for: how, and of which tensor."""

    def __init__(self, source: Source):
        self._source = source
        self._four = lru_cache(1)(self._in_four_bits)
        self._eight = lru_cache(1)(self._in_eight_bits)

    def __call__(self, asked: str) -> np.ndarray:
        how, name = asked.split(" ")
        return getattr(self, f"_{how}")(name)

    def _plain(self, name: str) -> np.ndarray:
        return self._source.plain(name)

    def _turned(self, name: str) -> np.ndarray:
        return self._source.plain(name).T

    def _four_codes(self, name: str) -> np.ndarray:
        return self._four(name)[0]

    def _four_scales(self, name: str) -> np.ndarray:
        return self._four(name)[1]

    def _eight_codes(self, name: str) -> np.ndarray:
        return self._eight(name)[0]

    def _eight_scales(self, name: str) -> np.ndarray:
        return self._eight(name)[1]

    def _in_four_bits(self, name: str) -> tuple[np.ndarray, np.ndarray]:
        scales, numbers = self._source.blocks(name)
        values = numbers * scales[:, None]
        # The largest number of a block becomes -8, the end that reaches further; then the scale is set to fit best.
        largest = values[np.arange(len(values)), np.abs(numbers.astype(np.int16)).argmax(1)]
        codes = np.clip(np.rint(values * _over(-8, largest)[:, None]), -8, 7)
        fitted = np.einsum("ij,ij->i", codes, values) * _over(1, np.einsum("ij,ij->i", codes, codes))
        codes = (codes + 8).astype(np.uint8)
        return codes[:, 0::2] | codes[:, 1::2] << 4, fitted

    def _in_eight_bits(self, name: str) -> tuple[np.ndarray, np.ndarray]:
        values = self._source.plain(name).reshape(-1, WIDE)
        scales = np.abs(values).max(1) / 127
        return (np.rint(values * _over(1, scales)[:, None]) + 128).astype(np.uint8), scales

    def _convolved(self, name: str) -> np.ndarray:
        """The sound parts keep how long a filter is apart from where it points."""
        points = self._source.plain(f"{name}.weight_v")
        points = points.reshape((1,) * (3 - points.ndim) + points.shape)
        length = np.sqrt(np.square(points, dtype=np.float64).sum((1, 2), keepdims=True))
        return (self._source.plain(f"{name}.weight_g").reshape(-1, 1, 1) * points / length).astype(np.float32)

    def _slope(self, name: str) -> np.ndarray:
        return 1 / (self._source.plain(name) + 1e-9)

    def _best_rate(self, name: str) -> np.ndarray:
        """The sound can come out for several sample rates; the last row is for 48 kHz."""
        return self._source.plain(name)[-1]

    def _cos(self, places: str) -> np.ndarray:
        return np.cos(self._angles(int(places))).astype(np.float32)

    def _sin(self, places: str) -> np.ndarray:
        return np.sin(self._angles(int(places))).astype(np.float32)

    def _angles(self, places: int) -> np.ndarray:
        stretch = self._source.plain("tslm.rope_short_factors")
        size = 2 * len(stretch)
        return np.outer(np.arange(places), 1 / (stretch * 10_000 ** (np.arange(0, size, 2) / size)))


def _over(top: float, below: np.ndarray) -> np.ndarray:
    return np.divide(np.float32(top), below, out=np.zeros_like(below), where=below != 0)


def turn(path: Path, folder: Path, progress: Callable[[float], None]) -> None:
    raw = folder / "raw"
    raw.mkdir(parents=True)
    with zipfile.ZipFile(GRAPHS) as graphs:
        lists = json.loads(graphs.read("tensors.json"))
        for name in lists:
            (raw / f"{name}.onnx").write_bytes(graphs.read(f"{name}.onnx"))
    whole = sum(len(tensors) for tensors in lists.values())
    done = 0
    with path.open("rb") as file:
        source = Source(file)
        make = Maker(source)
        for name, tensors in lists.items():
            with (raw / f"{name}.bin").open("wb") as out:
                for at, asked in tensors:
                    out.seek(at)
                    out.write(np.ascontiguousarray(make(asked)).data)
                    done += 1
                    progress(0.9 * done / whole)
        scales, numbers = source.blocks(WORDS)
        rows = source.shape(WORDS)[0]
        np.save(folder / "words.scales.npy", scales.reshape(rows, -1))
        np.save(folder / "words.numbers.npy", numbers.reshape(rows, -1, BLOCK))
    for name in lists:
        _settle(raw, folder, name)
    raw.rmdir()


def _settle(raw: Path, folder: Path, name: str) -> None:
    """Adds the numbers in the order this processor wants them. ONNX Runtime then leaves them in the file, from where
    the system takes them in and lets them go as it has room, instead of keeping 1.7 GB of memory for itself. On another
    processor it notices that they are not what it wants and lays them out in memory, as it would have done anyway."""
    import onnxruntime as ort

    graph, numbers = raw / f"{name}.onnx", raw / f"{name}.bin"
    if name in ("listen", "speak"):
        graph.replace(folder / graph.name)
        numbers.replace(folder / numbers.name)
        return
    options = ort.SessionOptions()
    options.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_EXTENDED
    options.optimized_model_filepath = str(folder / graph.name)
    for key, value in {
        "session.optimized_model_external_initializers_file_name": numbers.name,
        "session.optimized_model_external_initializers_min_size_in_bytes": "1024",
        "session.save_external_prepacked_constant_initializers": "1",
    }.items():
        options.add_session_config_entry(key, value)
    ort.InferenceSession(str(graph), options, providers=["CPUExecutionProvider"])
    graph.unlink()
    numbers.unlink()
