"""VoxCPM2, which speaks English, Thai, Indonesian and Chinese with the voice and the feeling of a recording.

The library that ran it before is one that Smart App Control on Windows refuses, so it is run here on ONNX Runtime
alone. What happens is what the model's own package does (Apache 2.0, github.com/OpenBMB/VoxCPM), with less work where
it cannot be heard. The recording and the text go in. Then, six and a quarter times a second of speech, one language
model thinks of what comes next and a smaller one of how it sounds, and from noise four frames of sound are drawn that
fit both. The frames become sound at the end."""

import ctypes
import math
import sys
from functools import cached_property
from pathlib import Path

import numpy as np
import onnxruntime as ort

from .voxcpm_files import PLACES

RATE = 48_000
HEARS = 16_000
"""Samples a second of the recording it follows."""
FRAME = 1920
"""Samples that come of one frame."""
PATCH, FEATURES = 4, 64
HEARD_PATCH = 2560
"""Samples of the recording that become one patch of four frames."""
LONGEST = 12
"""Seconds of a recording that are listened to. More of it costs memory and time and changes little."""
BEGINS, FOLLOWED, FOLLOWED_ENDS = 101, 103, 104
KEYS, HEAD = 2, 128

STEPS = 5
"""From noise to sound. The package takes nine plain ones; five that also look at where the last one led come out as
close to the exact way."""
GUIDE = 2.0
"""How much more the frames follow the text than they would by themselves."""
AT_ONCE, OVERLAP = 125, 24
"""Frames made into sound in one go, and those before them that it still hears."""


class VoxCPM:
    def __init__(self, folder: Path, words: Path, threads: int):
        self.folder = folder
        # Its parts take turns many times a second. With threads of their own they would stand in each other's way.
        ort.set_global_thread_pool_sizes(threads, 1)

        from tokenizers import Tokenizer

        self._pieces = Tokenizer.from_file(str(words))
        self._number = self._pieces.get_vocab()
        self._scales = np.load(folder / "words.scales.npy")
        self._words = np.load(folder / "words.numbers.npy", mmap_mode="r")
        self._hear, self._think = self._open("hear"), self._open("think")
        self._shape, self._draw = self._open("shape"), self._open("draw")
        self._followed: tuple[np.ndarray, np.ndarray] | None = None

    def _open(self, name: str) -> ort.InferenceSession:
        options = ort.SessionOptions()
        options.use_per_session_threads = False
        # Each line is of another length, and the arena would keep the memory of the longest of them all.
        options.enable_cpu_mem_arena = False
        opened = ort.InferenceSession(str(self.folder / f"{name}.onnx"), options, providers=["CPUExecutionProvider"])
        _make_room()
        return opened

    @cached_property
    def _listen(self) -> ort.InferenceSession:
        return self._open("listen")

    @cached_property
    def _speak(self) -> ort.InferenceSession:
        return self._open("speak")

    def follow(self, recording: np.ndarray) -> np.ndarray:
        """The voice of a recording at 16 kHz, in patches. The last one is remembered: a line is often said again."""
        recording = recording[: LONGEST * HEARS]
        whole = np.pad(recording, (0, -len(recording) % HEARD_PATCH)).astype(np.float32)
        if self._followed is None or not np.array_equal(self._followed[0], whole):
            frames = self._listen.run(None, {"sound": whole[None, None]})[0]
            self._followed = whole, frames[0].T.reshape(-1, PATCH, FEATURES)
        return self._followed[1]

    def say(
        self, text: str, longest: float, seed: int, followed: np.ndarray | None = None, useless: float = math.inf
    ) -> np.ndarray:
        """`longest` is in seconds: now and then it does not find the end. What gets to `useless` seconds is not made
        into sound, and nothing comes back."""
        luck = np.random.default_rng(seed)
        asked = [*self.pieces(text), BEGINS]
        count = 0 if followed is None else len(followed)
        if count:
            asked = [FOLLOWED, *[0] * count, FOLLOWED_ENDS, *asked]
        sounds = np.zeros((1, len(asked), 1), bool)
        sounds[:, 1 : 1 + count] = bool(count)
        words = self._embedded(asked)[None]
        heard = np.zeros_like(words)
        if count:
            heard[0, 1 : 1 + count] = words[0, 1 : 1 + count] = self._hear.run(None, {"patches": followed})[0]

        thought, rounded, *memory = self._think.run(None, {"words": words} | self._remembered(self._think, [], words))
        thought = np.where(sounds, rounded, thought)
        given = {"thought": thought, "heard": heard}
        plan, ends, *manner = self._shape.run(None, given | self._remembered(self._shape, [], words))

        patches = [np.zeros((PATCH, FEATURES), np.float32)]
        patch = PATCH * FRAME / RATE
        for at in range(min(round(longest / patch), PLACES - len(asked))):
            if at * patch >= useless:
                return np.zeros(0, np.float32)
            noise = luck.standard_normal((PATCH, FEATURES), np.float32)
            patches.append(self._drawn(plan, patches[-1], noise))
            if at > 2 and ends[0].argmax() == 1:
                break
            word = self._hear.run(None, {"patches": patches[-1][None]})[0][None]
            _, rounded, *memory = self._think.run(None, {"words": word} | self._remembered(self._think, memory, word))
            given = {"thought": rounded, "heard": word}
            plan, ends, *manner = self._shape.run(None, given | self._remembered(self._shape, manner, word))
        return self._as_sound(np.concatenate(patches[1:]))

    def pieces(self, text: str) -> list[int]:
        """The numbers of the pieces of a text. It learned Chinese character by character."""
        found: list[int] = []
        for piece in self._pieces.encode(" ".join(text.split()), add_special_tokens=False).tokens:
            letters = piece.replace("▁", "")
            chinese = len(letters) > 1 and all("一" <= letter <= "鿿" for letter in letters)
            found += [self._number.get(letter, 0) for letter in letters] if chinese else [self._number[piece]]
        return found

    def _embedded(self, asked: list[int]) -> np.ndarray:
        scales = self._scales[asked]
        return (self._words[asked] * scales[..., None]).reshape(len(asked), -1).astype(np.float32)

    @staticmethod
    def _remembered(model: ort.InferenceSession, past: list[np.ndarray], new: np.ndarray) -> dict[str, np.ndarray]:
        names = [one.name for one in model.get_inputs() if one.name.startswith("old_")]
        past = past or [np.zeros((1, KEYS, 0, HEAD), np.float32)] * len(names)
        whole = past[0].shape[2] + new.shape[1]
        # The names come in the order in which the model gives them back.
        sizes = {"seen": np.array([whole - 1], np.int32), "all": np.array([whole], np.int32)}
        return dict(zip(names, past, strict=True)) | sizes

    def _drawn(self, plan: np.ndarray, before: np.ndarray, frames: np.ndarray) -> np.ndarray:
        """Four frames out of noise. Every step is asked twice, with the plan and without, and goes further the way in
        which they differ."""
        both = {"plan": np.concatenate([plan, np.zeros_like(plan)]), "before": np.stack([before, before])}
        last: tuple[np.ndarray, float] | None = None
        for now, then in zip(TIMES, TIMES[1:], strict=False):
            asks = both | {"frames": np.stack([frames, frames]), "time": np.array([[now]], np.float32)}
            told, alone = self._draw.run(None, asks)[0]
            alone = alone * ((told * alone).sum() / ((alone * alone).sum() + 1e-8))
            way, far = alone + GUIDE * (told - alone), now - then
            bend = (way - last[0]) * (far / (2 * last[1])) if last else 0
            frames = (frames - far * (way + bend)).astype(np.float32)
            last = way, far
        return frames

    def _as_sound(self, frames: np.ndarray) -> np.ndarray:
        parts = []
        for at in range(0, len(frames), AT_ONCE):
            start = max(0, at - OVERLAP)
            some = frames[start : at + AT_ONCE].T[None]
            parts.append(self._speak.run(None, {"frames": some})[0][0, 0, (at - start) * FRAME :])
        return np.concatenate(parts)


def _make_room() -> None:
    """Opening a part reads its numbers in two orders, and only one of them is needed afterwards. Linux lets go of the
    rest by itself; Windows counts it as in use until it is told, which leaves a small machine with nothing free."""
    if sys.platform == "win32":
        kernel = ctypes.WinDLL("kernel32")
        kernel.GetCurrentProcess.restype = ctypes.c_void_p
        kernel.SetProcessWorkingSetSize.argtypes = ctypes.c_void_p, ctypes.c_size_t, ctypes.c_size_t
        everything = ctypes.c_size_t(-1)
        kernel.SetProcessWorkingSetSize(kernel.GetCurrentProcess(), everything, everything)


def _times() -> list[float]:
    """From nearly all noise to none, in smaller steps at the start."""
    even = np.linspace(0.9, 0, STEPS + 1)
    return (2 * even - 1 + np.cos(np.pi / 2 * even)).tolist()


TIMES = _times()
