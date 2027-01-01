"""The voice apart from everything else: an MDX-Net model over the spectrum of the sound, one window at a time.

sherpa-onnx can run this model too, but holds two windows and all the memory it ever asked for: 5 to 8 GB. Run here, it
takes about 1.5 GB and is no slower."""

import wave
from collections.abc import Callable
from pathlib import Path

import numpy as np
import soundfile as sf

from .config import threads
from .models import MODELS

RATE = 44_100
"""What the model was taught at. A sound at another rate comes out wrong."""
FFT, HOP, BINS, FRAMES = 6144, 1024, 3072, 256
WINDOW = HOP * (FRAMES - 1)
EDGE = FFT // 2
"""Samples heard at both ends of a window and thrown away, so the seams cannot be heard."""
KEPT = WINDOW - 2 * EDGE
TAPER = np.hanning(FFT + 1)[:-1].astype(np.float32)
Model = Callable[[np.ndarray], np.ndarray]


def separate(sound: Path, voice: Path, bed: Path, progress: Callable[[float, float], None]) -> None:
    """Splits a sound at RATE into the voice (one channel) and everything else.

    What is split is kept as it goes: a try that was broken off is taken up at the window it had reached. The two files
    are there only once all of it is done."""
    model = load()
    voice_raw, bed_raw = voice.with_suffix(".pcm"), bed.with_suffix(".pcm")
    with sf.SoundFile(sound) as source, voice_raw.open("ab") as voice_out, bed_raw.open("ab") as bed_out:
        total = source.frames
        done = min(voice_out.tell() // 2, bed_out.tell() // 4, total) // KEPT * KEPT
        voice_out.truncate(done * 2)
        bed_out.truncate(done * 4)
        for start in range(done, total, KEPT):
            source.seek(max(0, start - EDGE))
            heard = source.read(min(WINDOW, start - EDGE + WINDOW), dtype="float32", always_2d=True).T
            before = max(0, EDGE - start)
            window = np.pad(heard, ((0, 0), (before, WINDOW - before - heard.shape[1])))
            said = from_spectrum(model(to_spectrum(window)))
            keep = slice(EDGE, EDGE + min(KEPT, total - start))
            voice_out.write(_pcm(said[:, keep].mean(axis=0)))
            bed_out.write(_pcm((window - said)[:, keep].T))
            voice_out.flush()
            bed_out.flush()
            progress(min(total, start + KEPT) / RATE, total / RATE)
    _as_wav(voice_raw, voice, 1)
    _as_wav(bed_raw, bed, 2)
    voice_raw.unlink()
    bed_raw.unlink()


def load() -> Model:
    import onnxruntime

    options = onnxruntime.SessionOptions()
    options.intra_op_num_threads = threads()
    # Both keep memory for the next window; without them it is given back, at no cost in time.
    options.enable_cpu_mem_arena = False
    options.enable_mem_pattern = False
    session = onnxruntime.InferenceSession(str(MODELS["separate"].path), options, providers=["CPUExecutionProvider"])
    return lambda spectrum: session.run(None, {"input": spectrum})[0]


def to_spectrum(window: np.ndarray) -> np.ndarray:
    """Two channels of sound as the model reads them: the real and the imaginary part of each, by pitch and time."""
    padded = np.pad(window, ((0, 0), (EDGE, EDGE)), mode="reflect")
    frames = np.lib.stride_tricks.sliding_window_view(padded, FFT, axis=1)[:, ::HOP]
    pitches = np.fft.rfft(frames * TAPER, axis=2)[:, :, :BINS].transpose(0, 2, 1)
    return np.stack([pitches.real, pitches.imag], axis=1).reshape(1, 4, BINS, FRAMES).astype(np.float32)


def from_spectrum(spectrum: np.ndarray) -> np.ndarray:
    parts = spectrum.reshape(2, 2, BINS, FRAMES)
    pitches = np.pad(parts[:, 0] + 1j * parts[:, 1], ((0, 0), (0, FFT // 2 + 1 - BINS), (0, 0)))
    frames = np.fft.irfft(pitches.transpose(0, 2, 1), FFT, axis=2) * TAPER
    sound = np.zeros((2, WINDOW + FFT), np.float32)
    weight = np.zeros(WINDOW + FFT, np.float32)
    for at in range(FRAMES):
        sound[:, at * HOP : at * HOP + FFT] += frames[:, at]
        weight[at * HOP : at * HOP + FFT] += TAPER**2
    return (sound / np.maximum(weight, 1e-8))[:, EDGE : EDGE + WINDOW]


def _pcm(sound: np.ndarray) -> bytes:
    return (np.clip(sound, -1, 1) * 32767).round().astype("<i2").tobytes()


def _as_wav(raw: Path, target: Path, channels: int) -> None:
    aside = target.with_suffix(".part")
    with raw.open("rb") as source, wave.open(str(aside), "wb") as out:
        out.setparams((channels, 2, RATE, 0, "NONE", ""))
        while block := source.read(1 << 22):
            out.writeframesraw(block)
    aside.replace(target)
