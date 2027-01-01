"""Hearing Thai quickly enough for a broadcast: Typhoon ASR Edge, run on ONNX Runtime without its own library.

It is about forty times lighter than the recogniser the dubbing program uses, so a piece that is still growing can be
heard again several times a second. That also tells where people pause, which loudness does not while the game plays."""

from typing import NamedTuple

import numpy as np
import onnxruntime as ort

from dub.listen import word_pieces
from dub.models import MODELS, _together, models_dir

RATE = 16_000
FFT, WINDOW, HOP, PITCHES = 512, 400, 160, 80
FRAME = 0.08
"""Seconds between two answers of the model."""

FOLDER = "typhoon-asr-edge"
_FROM = (
    "https://huggingface.co/pythainlp/pythaiasr-typhoon-asr-edge-onnx/resolve/d88e2cb8c0f21ac3fc017ae02f83668e4c0482d3"
)
MODELS.update(
    _together(
        FOLDER,
        _FROM,
        [
            ("encoder.int8.onnx", 37_776_336, "f662f442c25614e14d229a245ddb49da5cb3eeca56f2e1b688ef128b7ef22569"),
            ("ctc_head.int8.onnx", 535_492, "24a2de4b69e2c1549876951166c262b7785e6495894c0374f535127a9c95c07d"),
            ("tokenizer.model", 39_812, "583a8eff9711bf6aef637d83ee617c5fcf8d56b25cb18f3a9b3f3ed45402f1f9"),
        ],
    )
)


class Sound(NamedTuple):
    text: str
    at: float
    """When it was said, in seconds from the start of what was heard."""
    sure: float
    """How sure the model is of it. Of Thai it is, of other languages, which it writes down as nonsense, it is not."""


class ThaiEars:
    def __init__(self, threads: int = 2):
        folder = models_dir() / FOLDER
        options = ort.SessionOptions()
        options.intra_op_num_threads = threads
        self._encoder, self._head = (
            ort.InferenceSession(str(folder / f"{part}.int8.onnx"), options, providers=["CPUExecutionProvider"])
            for part in ("encoder", "ctc_head")
        )
        self._pieces = [piece for piece, _ in word_pieces((folder / "tokenizer.model").read_bytes())]

    def hear(self, sound: np.ndarray) -> list[Sound]:
        seen = spectrum(sound)
        encoded, _ = self._encoder.run(None, {"audio_signal": seen, "length": np.array([seen.shape[2]])})
        likely = self._head.run(None, {"encoder_output": encoded})[0][0]
        best, sure = likely.argmax(axis=1), np.exp(likely.max(axis=1))
        # The same answer twice in a row is one sound held on to; the number after the last piece means silence.
        new = np.flatnonzero((np.diff(best, prepend=-1) != 0) & (best < len(self._pieces)))
        return [Sound(self._pieces[best[frame]], float(frame * FRAME), float(sure[frame])) for frame in new]


def written(sounds: list[Sound]) -> str:
    return "".join(sound.text for sound in sounds).replace("▁", " ").strip()


def spectrum(sound: np.ndarray) -> np.ndarray:
    """Loudness by pitch and time, each pitch measured against itself over the whole piece."""
    clear = np.append(sound[:1], sound[1:] - 0.97 * sound[:-1])
    frames = np.lib.stride_tricks.sliding_window_view(np.pad(clear, FFT // 2), FFT)[::HOP] * TAPER
    loud = np.log(np.abs(np.fft.rfft(frames)) ** 2 @ BANDS.T + 2**-24).T
    even = (loud - loud.mean(axis=1, keepdims=True)) / (loud.std(axis=1, ddof=1, keepdims=True) + 1e-5)
    return even.astype(np.float32)[None]


def _bands() -> np.ndarray:
    """How much each frequency gives to each pitch: evenly spaced up to 1 kHz, ever wider above it."""
    step = np.log(6.4) / 27
    pitch = np.linspace(0, 15 + np.log(RATE / 2 / 1000) / step, PITCHES + 2)
    at = np.where(pitch < 15, pitch * 200 / 3, 1000 * np.exp((pitch - 15) * step))
    frequencies = np.linspace(0, RATE / 2, FFT // 2 + 1)
    low, middle, high = at[:-2, None], at[1:-1, None], at[2:, None]
    rising, falling = (frequencies - low) / (middle - low), (high - frequencies) / (high - middle)
    return np.maximum(0, np.minimum(rising, falling)) * 2 / (high - low)


TAPER = np.pad(np.hanning(WINDOW), (FFT - WINDOW) // 2)
BANDS = _bands()
