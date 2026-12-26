"""From the sound of a video to its lines: voice apart from the match, then who said what, when."""

import itertools
import wave
from collections.abc import Callable
from pathlib import Path

import numpy as np
import sherpa_onnx
import soundfile as sf

from . import media
from .config import SAMPLE_RATE, DubError, threads
from .models import MODELS
from .translate import Word

RATE = 44_100
"""What the splitter was taught at. It answers at this rate whatever it is given, so it is given this."""
CHUNK = 9
"""Seconds split at once. With the margins this fills two windows of the model; 30 would take 7 GB of memory, not 5."""
MARGIN = 1
"""Seconds heard on both sides of a chunk and thrown away, so the seams cannot be heard."""
PAUSE = 0.4
"""A shorter pause does not end a line."""
SHORTEST = 1.5
"""Seconds under which a line is too short to be said well alone, so it joins the nearer neighbour."""
NEAR = 0.8
LONGEST = 11.0
"""Seconds after which a line is cut at its widest pause: longer ones are hard to translate to length."""

Progress = Callable[[float, float], None]


def separate(sound: Path, voice: Path, bed: Path, progress: Progress) -> None:
    """Splits a sound at RATE into the voice (one channel) and everything else, a little at a time to save memory.

    What is split is kept as it goes: a try that was broken off is taken up at the piece it had reached. The two files
    are there only once all of it is done."""
    model = sherpa_onnx.OfflineSourceSeparationModelConfig(
        uvr=sherpa_onnx.OfflineSourceSeparationUvrModelConfig(model=str(MODELS["separate"].path)), num_threads=threads()
    )
    engine = sherpa_onnx.OfflineSourceSeparation(sherpa_onnx.OfflineSourceSeparationConfig(model=model))
    voice_raw, bed_raw = voice.with_suffix(".pcm"), bed.with_suffix(".pcm")
    with sf.SoundFile(sound) as source, voice_raw.open("ab") as voice_out, bed_raw.open("ab") as bed_out:
        total, size = source.frames, CHUNK * RATE
        done = min(voice_out.tell() // 2, bed_out.tell() // 4, total) // size * size
        voice_out.truncate(done * 2)
        bed_out.truncate(done * 4)
        for start in range(done, total, size):
            first = max(0, start - MARGIN * RATE)
            source.seek(first)
            block = source.read((start - first) + size + MARGIN * RATE, dtype="float32", always_2d=True)
            stems = engine.process(sample_rate=RATE, samples=np.ascontiguousarray(block.T)).stems
            keep = slice(start - first, start - first + min(size, total - start))
            for out, stem in ((voice_out, np.array(stems[0].data).mean(axis=0)), (bed_out, np.array(stems[1].data).T)):
                out.write((np.clip(stem[keep], -1, 1) * 32767).round().astype("<i2").tobytes())
                out.flush()
            progress(min(total, start + size) / RATE, total / RATE)
    _as_wav(voice_raw, voice, 1)
    _as_wav(bed_raw, bed, 2)
    voice_raw.unlink()
    bed_raw.unlink()


def _as_wav(raw: Path, target: Path, channels: int) -> None:
    aside = target.with_suffix(".part")
    with raw.open("rb") as source, wave.open(str(aside), "wb") as out:
        out.setparams((channels, 2, RATE, 0, "NONE", ""))
        while block := source.read(1 << 22):
            out.writeframesraw(block)
    aside.replace(target)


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


def words(voice: Path, progress: Progress) -> list[list[Word]]:
    """What the narrator says, word by word, in lines cut at the pauses. There is no punctuation in it."""
    folder = MODELS["words-vi"].path
    engine = sherpa_onnx.OfflineRecognizer.from_transducer(
        encoder=str(folder / "encoder.int8.onnx"),
        decoder=str(folder / "decoder.onnx"),
        joiner=str(folder / "joiner.int8.onnx"),
        tokens=str(folder / "tokens.txt"),
        num_threads=threads(),
        decoding_method="modified_beam_search",
    )
    sound = media.samples(voice)
    found: list[list[Word]] = []
    runs = joined(speech_runs(sound))
    for index, (start, end) in enumerate(runs):
        first = max(0.0, start - 0.15)
        stream = engine.create_stream()
        stream.accept_waveform(16_000, sound[int(first * 16_000) : int((end + 0.15) * 16_000)])
        engine.decode_stream(stream)
        said = _words(stream.result, first, start, end)
        if said:
            found += cut_long(said)
        progress(index + 1, len(runs))
    if not found:
        raise DubError("NO_SPEECH", "nobody speaks in this video")
    return found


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
