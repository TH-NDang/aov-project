"""Everything done with FFmpeg: opening a video, cutting and stretching sound, and the finished files."""

import base64
import json
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf

from .config import SAMPLE_RATE, DubError, tool

PEAKS_PER_SECOND = 50
TRACK_LANGUAGES = {"vi": "vie", "en": "eng", "th": "tha", "id": "ind", "zh": "zho"}
"""MP4 only takes the names of three letters."""


def run(*args: object, feed: bytes | None = None) -> bytes:
    command = [tool("ffmpeg"), "-v", "error", "-y", *(["-nostdin"] if feed is None else []), *map(str, args)]
    done = subprocess.run(command, input=feed, capture_output=True)
    if done.returncode:
        raise DubError("FFMPEG_FAILED", done.stderr.decode(errors="replace").strip()[-400:])
    return done.stdout


def probe(path: Path) -> dict:
    done = subprocess.run(
        [tool("ffprobe"), "-v", "error", "-of", "json", "-show_format", "-show_streams", str(path)],
        capture_output=True,
    )
    if done.returncode:
        raise DubError("NOT_A_VIDEO", done.stderr.decode(errors="replace").strip()[-400:])
    info = json.loads(done.stdout)
    picture = next(
        (s for s in info["streams"] if s["codec_type"] == "video" and not s["disposition"].get("attached_pic")), None
    )
    sound = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)
    if not picture:
        raise DubError("NOT_A_VIDEO", "no picture in the file")
    if not sound:
        raise DubError("NO_SOUND", "no sound in the file")
    return {
        "duration": round(float(info["format"]["duration"]), 3),
        "width": picture["width"],
        "height": picture["height"],
        "playable": picture["codec_name"] == "h264"
        and picture.get("pix_fmt") == "yuv420p"
        and sound["codec_name"] in ("aac", "mp3")
        and "mp4" in info["format"]["format_name"],
    }


def playable_copy(source: Path, target: Path) -> None:
    """A copy every browser plays, for files such as MKV or HEVC. The finished video is still made from the source."""
    run(
        "-i",
        source,
        "-map",
        "0:v:0",
        "-map",
        "0:a:0",
        "-vf",
        "scale='min(1280,iw)':-2",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "23",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "160k",
        "-movflags",
        "+faststart",
        target,
    )


def poster(source: Path, at: float, target: Path) -> None:
    run("-ss", at, "-i", source, "-frames:v", "1", "-vf", "scale=640:-2", "-q:v", "4", target)


def bed_copy(bed: Path, target: Path) -> None:
    """The background as the screen plays it, small enough to send."""
    run("-i", bed, "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", target)


def samples(path: Path, rate: int = 16_000, start: float = 0, seconds: float | None = None) -> np.ndarray:
    cut = ["-ss", start, *(["-t", seconds] if seconds else [])]
    return np.frombuffer(run(*cut, "-i", path, "-ac", 1, "-ar", rate, "-f", "f32le", "-"), np.float32).copy()


def filtered(sound: np.ndarray, rate: int, filters: str) -> np.ndarray:
    """One channel through a filter chain, out at the working rate."""
    out = run(
        "-f",
        "f32le",
        "-ar",
        rate,
        "-ac",
        1,
        "-i",
        "-",
        "-af",
        filters,
        "-ar",
        SAMPLE_RATE,
        "-f",
        "f32le",
        "-",
        feed=sound.astype(np.float32).tobytes(),
    )
    return np.frombuffer(out, np.float32).copy()


def peaks(sound: np.ndarray, rate: int) -> str:
    """The outline of a sound, one byte per fiftieth of a second, as text for the screen to draw."""
    size = rate // PEAKS_PER_SECOND
    whole = (
        np.abs(sound[: len(sound) // size * size]).reshape(-1, size).max(axis=1) if len(sound) >= size else sound[:0]
    )
    return base64.b64encode((np.sqrt(np.clip(whole, 0, 1)) * 255).astype(np.uint8).tobytes()).decode()


def tidy_take(sound: np.ndarray, rate: int) -> np.ndarray:
    """Silence off both ends, one loudness for every line, and soft edges."""
    window = max(1, rate // 100)
    level = np.sqrt(np.convolve(sound**2, np.ones(window) / window, "same"))
    loud = np.flatnonzero(level > max(level.max() * 0.02, 1e-4)) if len(sound) else []
    if len(loud) == 0:
        raise DubError("SILENT_TAKE", "the voice said nothing")
    sound = sound[max(0, loud[0] - rate // 50) : loud[-1] + rate * 8 // 100]
    sound = filtered(sound, rate, "anull")
    sound *= 0.1 / (np.sqrt(np.mean(sound**2)) + 1e-9)
    edge = SAMPLE_RATE // 125
    sound[:edge] *= np.linspace(0, 1, edge)
    sound[-edge:] *= np.linspace(1, 0, edge)
    return np.clip(sound, -1, 1)


def faster(source: Path, rate: float, target: Path) -> None:
    run("-i", source, "-af", f"atempo={rate:.3f}", target)


def voice_track(parts: list[tuple[float, Path, float | None]], total: float, target: Path) -> None:
    """Every line at its place on one long track. A part is (start, file, seconds it may last)."""
    track = np.zeros(int(total * SAMPLE_RATE), np.float32)
    for start, path, room in parts:
        sound, _ = sf.read(path, dtype="float32")
        if room and len(sound) > room * SAMPLE_RATE:
            sound = sound[: int(room * SAMPLE_RATE)].copy()
            edge = min(len(sound), SAMPLE_RATE // 20)
            sound[-edge:] *= np.linspace(1, 0, edge)
        at = int(start * SAMPLE_RATE)
        room_left = max(0, len(track) - at)
        track[at : at + len(sound)] += sound[:room_left]
    sf.write(target, np.clip(track, -1, 1), SAMPLE_RATE, subtype="PCM_16")


MADE_BY_AI = "The voice in this file was made by AI."
"""Written into every file that leaves the program. None of the voices has a mark in the sound itself."""


def mix(voice: Path, bed: Path, bed_volume: float, target: Path) -> None:
    """The new voice over the old background, which steps back while someone speaks. Loudness as YouTube plays it."""
    run(
        "-i",
        voice,
        "-i",
        bed,
        "-filter_complex",
        f"[0:a]aformat=channel_layouts=stereo,asplit[v][k];[1:a]aresample=48000,volume={bed_volume:.2f}[q];"
        "[q][k]sidechaincompress=threshold=0.02:ratio=2.5:attack=30:release=350[b];"
        "[b][v]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-metadata",
        f"comment={MADE_BY_AI}",
        "-movflags",
        "+faststart",
        target,
    )


def with_sound(source: Path, sound: Path, language: str, target: Path) -> None:
    """The original picture, untouched, with the new sound."""
    run(
        "-i",
        source,
        "-i",
        sound,
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-c",
        "copy",
        "-metadata:s:a:0",
        f"language={TRACK_LANGUAGES[language]}",
        "-metadata",
        f"comment={MADE_BY_AI}",
        "-movflags",
        "+faststart",
        target,
    )
