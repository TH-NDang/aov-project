"""Which language is spoken in a video, told from a few pieces of its own sound before any other work is done.

Whisper names the language before it writes anything down, and only that first answer is asked for. The game may go on
playing behind the voice, so nothing has to be split first. Its smallest model would do for most videos, but takes Thai
for Vietnamese now and then.
"""

import math
from collections.abc import Callable
from pathlib import Path
from typing import TypedDict

import numpy as np
import onnxruntime as ort

from . import media
from .config import threads
from .models import TONGUE, models_dir

RATE = 16_000
SECONDS = 30
"""What the model hears at once."""
FFT, HOP, PITCHES = 400, 160, 80
ENOUGH, PIECES = 2, 8
"""Pieces listened to before it may be sure, and at most."""
CLEAR, SURE, HEARD = 0.85, 0.6, 0.35
"""The part of all that was heard one language has to have to end the search, the part to be sure of it in the end, and
the least that counts as speech."""
KIN = {"ms": "id", "jw": "id", "su": "id", "lo": "th"}
"""Languages close enough to one of ours to be taken for it. No video here is in them."""
OURS = ("vi", "en", "th", "id", "zh")


class Guess(TypedDict):
    spoken: str | None
    """None when nobody speaks, or in a language that is not one of ours."""
    sure: bool


def recognise(video: Path, progress: Callable[[float, float], None]) -> Guess:
    """Listens to pieces from all over the video until one language stands out."""
    ears = Ears(models_dir() / TONGUE)
    heard: dict[str, float] = {}
    starts = places(media.probe(video)["duration"])
    for done, start in enumerate(starts, 1):
        for language, share in ears.languages(media.samples(video, RATE, start, SECONDS)).items():
            language = KIN.get(language, language)
            heard[language] = heard.get(language, 0) + share
        progress(done, len(starts))
        if done >= ENOUGH and max(heard.values()) >= max(1.0, CLEAR * sum(heard.values())):
            break
    return judged(heard)


def places(duration: float) -> list[float]:
    """Where the pieces start: spread over the video, the ones nearest to its middle first, for a long one opens and
    ends with music."""
    room = max(0.0, duration - SECONDS)
    edge = min(SECONDS, room / 8)
    pieces = min(PIECES, math.ceil(duration / SECONDS))
    starts = [round(float(start), 2) for start in np.linspace(edge, room - edge, pieces)]
    return sorted(starts, key=lambda start: abs(start - room / 2))


def judged(heard: dict[str, float]) -> Guess:
    best = max(heard, key=heard.__getitem__)
    if best not in OURS or heard[best] < HEARD:
        return {"spoken": None, "sure": False}
    return {"spoken": best, "sure": heard[best] >= max(SURE, SURE * sum(heard.values()))}


class Ears:
    def __init__(self, folder: Path):
        options = ort.SessionOptions()
        options.intra_op_num_threads = threads()
        options.enable_cpu_mem_arena = False
        self._hear, self._name = (
            ort.InferenceSession(str(folder / f"base-{part}.int8.onnx"), options, providers=["CPUExecutionProvider"])
            for part in ("encoder", "decoder")
        )
        told = self._hear.get_modelmeta().custom_metadata_map
        self._start = int(told["sot"])
        self._words = dict(
            zip(told["all_language_codes"].split(","), map(int, told["all_language_tokens"].split(",")), strict=True)
        )
        self._memory = (int(told["n_text_layer"]), 1, int(told["n_text_ctx"]), int(told["n_text_state"]))

    def languages(self, sound: np.ndarray) -> dict[str, float]:
        """How likely each language is. Together they come to 1 only when someone speaks: the rest is for silence."""
        keys, values = self._hear.run(None, {"mel": spectrum(sound)[None]})
        nothing = np.zeros(self._memory, np.float32)
        asked = {
            "tokens": np.array([[self._start]]),
            "in_n_layer_self_k_cache": nothing,
            "in_n_layer_self_v_cache": nothing,
            "n_layer_cross_k": keys,
            "n_layer_cross_v": values,
            "offset": np.array([0]),
        }
        answer = self._name.run(["logits"], asked)[0][0, -1]
        likely = np.exp(answer - answer.max())
        likely /= likely.sum()
        return {language: float(likely[word]) for language, word in self._words.items()}


def spectrum(sound: np.ndarray) -> np.ndarray:
    """Half a minute as Whisper reads it: loudness by pitch and time, 100 steps a second."""
    whole = np.zeros(RATE * SECONDS, np.float32)
    whole[: len(sound)] = sound[: len(whole)]
    padded = np.pad(whole, FFT // 2, mode="reflect")
    frames = np.lib.stride_tricks.sliding_window_view(padded, FFT)[::HOP][: len(whole) // HOP]
    power = np.abs(np.fft.rfft(frames * TAPER, axis=1)) ** 2
    loud = np.log10(np.maximum(BANDS @ power.T, 1e-10))
    return ((np.maximum(loud, loud.max() - 8) + 4) / 4).astype(np.float32)


def _bands() -> np.ndarray:
    """How much each frequency gives to each of the 80 pitches: evenly spaced up to 1 kHz, ever wider above it."""
    edge, step = 15.0, np.log(6.4) / 27
    top = edge + np.log(RATE / 2 / 1000) / step
    pitch = np.linspace(0, top, PITCHES + 2)
    at = np.where(pitch < edge, pitch * 200 / 3, 1000 * np.exp((pitch - edge) * step))
    frequencies = np.linspace(0, RATE / 2, FFT // 2 + 1)
    low, middle, high = at[:-2, None], at[1:-1, None], at[2:, None]
    rising, falling = (frequencies - low) / (middle - low), (high - frequencies) / (high - middle)
    return np.maximum(0, np.minimum(rising, falling)) * 2 / (high - low)


TAPER = np.hanning(FFT + 1)[:-1]
BANDS = _bands()
