"""From the voice of a video to its lines: when someone speaks, and what is said."""

import itertools
import struct
import tempfile
from collections.abc import Callable
from pathlib import Path
from typing import TypedDict

import numpy as np
import sherpa_onnx
import soundfile as sf

from . import media, names
from .config import SAMPLE_RATE, DubError, threads
from .models import MODELS
from .translate import Word

PAUSE = 0.4
"""A shorter pause does not end a line."""
SHORTEST = 1.5
"""Seconds under which a line is too short to be said well alone, so it joins the nearer neighbour."""
NEAR = 0.8
LONGEST = 11.0
"""Seconds after which a line is cut at its widest pause: longer ones are hard to translate to length."""

Progress = Callable[[float, float], None]


def speech_runs(sound: np.ndarray) -> list[tuple[float, float]]:
    """When someone speaks, from the voice alone at 16 kHz."""
    config = sherpa_onnx.VadModelConfig()
    config.silero_vad.model = str(MODELS["speech"].path)
    config.silero_vad.min_silence_duration = 0.25
    config.silero_vad.max_speech_duration = 20
    config.sample_rate = 16_000
    detector = sherpa_onnx.VoiceActivityDetector(config, buffer_size_in_seconds=120)
    runs: list[tuple[float, float]] = []

    def collect() -> None:
        while not detector.empty():
            start = detector.front.start / 16_000
            runs.append((start, start + len(detector.front.samples) / 16_000))
            detector.pop()

    for at in range(0, len(sound), 512):
        detector.accept_waveform(sound[at : at + 512])
        collect()
    detector.flush()
    collect()
    return runs


def joined(runs: list[tuple[float, float]]) -> list[tuple[float, float]]:
    """Runs of one breath become one line, and a line of a word or two joins the one it is nearest to."""
    lines: list[tuple[float, float]] = []
    for start, end in runs:
        if lines and start - lines[-1][1] < PAUSE and end - lines[-1][0] <= LONGEST:
            lines[-1] = (lines[-1][0], end)
        else:
            lines.append((start, end))
    at = 0
    while at < len(lines):
        start, end = lines[at]
        beside = [
            i for i in (at - 1, at + 1) if 0 <= i < len(lines) and _fit_together(lines[min(at, i)], lines[max(at, i)])
        ]
        if end - start < SHORTEST and beside:
            first = min(at, min(beside, key=lambda i: lines[max(at, i)][0] - lines[min(at, i)][1]))
            lines[first : first + 2] = [(lines[first][0], lines[first + 1][1])]
            at = first
        else:
            at += 1
    return lines


def _fit_together(first: tuple[float, float], second: tuple[float, float]) -> bool:
    return second[0] - first[1] <= NEAR and second[1] - first[0] <= LONGEST


def cut_long(words: list[Word]) -> list[list[Word]]:
    """The words of a line that is still too long, cut at the widest pause between them."""
    if words[-1][2] - words[0][1] <= LONGEST or len(words) < 6:
        return [words]
    middle = range(2, len(words) - 2)
    at = max(middle, key=lambda i: words[i][1] - words[i - 1][1] - abs(i - len(words) / 2) * 0.02)
    return cut_long(words[:at]) + cut_long(words[at:])


NAMES_WEIGHT = 4.0
"""How much more likely a name of the game is taken to be. On 25 lines full of names, teams and numbers it brought the
names heard right from 21 to 40 of 61, and made no name out of plain words in the sample."""


def _plain_recogniser() -> sherpa_onnx.OfflineRecognizer:
    folder = MODELS["words-vi"].path
    return sherpa_onnx.OfflineRecognizer.from_transducer(
        encoder=str(folder / "encoder.int8.onnx"),
        decoder=str(folder / "decoder.onnx"),
        joiner=str(folder / "joiner.int8.onnx"),
        tokens=str(folder / "tokens.txt"),
        num_threads=threads(),
    )


def _recogniser() -> sherpa_onnx.OfflineRecognizer:
    folder = MODELS["words-vi"].path
    with tempfile.TemporaryDirectory(prefix="dub-", ignore_cleanup_errors=True) as aside:
        listened_for, pieces = Path(aside) / "names.txt", Path(aside) / "pieces.txt"
        listened_for.write_text("\n".join(names.listened_for()), encoding="utf-8")
        pieces.write_text(
            "".join(f"{piece}\t{score}\n" for piece, score in word_pieces((folder / "bpe.model").read_bytes())),
            encoding="utf-8",
        )
        return sherpa_onnx.OfflineRecognizer.from_transducer(
            encoder=str(folder / "encoder.int8.onnx"),
            decoder=str(folder / "decoder.onnx"),
            joiner=str(folder / "joiner.int8.onnx"),
            tokens=str(folder / "tokens.txt"),
            num_threads=threads(),
            decoding_method="modified_beam_search",
            max_active_paths=20,
            hotwords_file=str(listened_for),
            hotwords_score=NAMES_WEIGHT,
            modeling_unit="bpe",
            bpe_vocab=str(pieces),
        )


def word_pieces(model: bytes) -> list[tuple[str, float]]:
    """The parts of words a SentencePiece model knows, with their scores: the recogniser wants them as text to take
    names apart. The file is plain enough to read without the library: field 1, repeated, of a piece (1) and a score
    (2)."""
    found = []
    at = 0
    while at < len(model) and model[at] == 0x0A:
        size, at = _number(model, at + 1)
        end = at + size
        length, start = _number(model, at + 1)
        piece = model[start : start + length].decode()
        score = struct.unpack_from("<f", model, start + length + 1)[0]
        found.append((piece, score))
        at = end
    return found


def _number(data: bytes, at: int) -> tuple[int, int]:
    """A number of the protobuf kind and where it ends: seven bits a byte, the lowest first."""
    value = shift = 0
    while True:
        byte = data[at]
        value |= (byte & 0x7F) << shift
        at, shift = at + 1, shift + 7
        if byte < 0x80:
            return value, at


class Heard(TypedDict):
    lines: list[list[Word]]
    """Word by word, cut at the pauses. There is no punctuation in it."""
    otherwise: list[tuple[float, str]]
    """What is heard without listening for names, where it differs, by the moment it begins at. Listening for names
    finds more of them, and now and then one that nobody said."""


def words(voice: Path, progress: Progress) -> Heard:
    """What the narrator says."""
    engine, plain = _recogniser(), _plain_recogniser()
    sound = media.samples(voice)
    found: list[list[Word]] = []
    otherwise: list[tuple[float, str]] = []
    runs = joined(speech_runs(sound))
    for index, (start, end) in enumerate(runs):
        first = max(0.0, start - 0.15)
        part = sound[int(first * 16_000) : int((end + 0.15) * 16_000)]
        said, as_well = (_words(_hear(one, part), first, start, end) for one in (engine, plain))
        if said:
            found += cut_long(said)
            text = " ".join(word for word, _, _ in as_well)
            if text and text != " ".join(word for word, _, _ in said):
                otherwise.append((said[0][1], text))
        progress(index + 1, len(runs))
    if not found:
        raise DubError("NO_SPEECH", "nobody speaks in this video")
    return {"lines": found, "otherwise": otherwise}


def _hear(engine: sherpa_onnx.OfflineRecognizer, sound: np.ndarray) -> object:
    stream = engine.create_stream()
    stream.accept_waveform(16_000, sound)
    engine.decode_stream(stream)
    return stream.result


def as_line(words: list[Word]) -> dict:
    text = " ".join(word for word, _, _ in words)
    return {"start": words[0][1], "end": words[-1][2], "text": text[0].upper() + text[1:]}


def _words(result: object, offset: float, start: float, end: float) -> list[Word]:
    """The recogniser says when each word begins; it ends where the next begins, or after as long as it takes to say."""
    said: list[tuple[str, float]] = []
    for token, at in zip(result.tokens, result.timestamps, strict=False):
        piece = token.replace("▁", " ").lower()
        if piece.startswith(" ") or not said:
            said.append((piece.strip(), max(start, offset + at)))
        else:
            said[-1] = (said[-1][0] + piece, said[-1][1])
    said = [word for word in said if word[0]]
    ends = [min(next_[1], at + 0.45) for (_, at), next_ in itertools.pairwise(said)] + [end]
    return [(word, at, stop) for (word, at), stop in zip(said, ends, strict=False)]


def reference(voice: Path, start: float, end: float, target: Path) -> None:
    """The narrator saying this very line, for the new voice to follow. A very short line takes in what is around it."""
    lack = max(0.0, 2.0 - (end - start)) / 2
    first = max(0.0, start - 0.05 - lack)
    sf.write(target, media.samples(voice, SAMPLE_RATE, first, end + 0.05 + lack - first), SAMPLE_RATE)
