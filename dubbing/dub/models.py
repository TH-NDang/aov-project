"""The model files: where each comes from, how big it is, and fetching it once."""

import hashlib
import shutil
import tarfile
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

from .config import DubError, models_dir

SHERPA = "https://github.com/k2-fsa/sherpa-onnx/releases/download"


@dataclass(frozen=True)
class Model:
    url: str
    size: int
    sha256: str
    folder: str = ""
    """The folder an archive unpacks to; empty for a single file."""

    @property
    def path(self) -> Path:
        return models_dir() / (self.folder or self.url.rsplit("/", 1)[-1])


MODELS = {
    "separate": Model(
        f"{SHERPA}/source-separation-models/UVR-MDX-NET-Voc_FT.onnx",
        66_762_795,
        "e411182ce2c53541fefdcc99a8f46f2fe03978eb22038b9497c1d9d95a00fad4",
    ),
    "speech": Model(
        f"{SHERPA}/asr-models/silero_vad.onnx",
        643_854,
        "9e2449e1087496d8d4caba907f23e0bd3f78d91fa552479bb9c23ac09cbb1fd6",
    ),
    "words-vi": Model(
        f"{SHERPA}/asr-models/sherpa-onnx-zipformer-vi-30M-int8-2026-02-09.tar.bz2",
        26_442_384,
        "da8b637947091829d7ee9eda23da2a4ec7caa399233a3f4e34eb719fb2ea6b9b",
        "sherpa-onnx-zipformer-vi-30M-int8-2026-02-09",
    ),
    "voice-light": Model(
        f"{SHERPA}/tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2",
        128_774_318,
        "82fa96f91c4ef8abaae3a14a3f4153facf88bed821d1f7331cec2700f432c427",
        "sherpa-onnx-supertonic-3-tts-int8-2026-05-11",
    ),
    "voice-near": Model(
        f"{SHERPA}/tts-models/sherpa-onnx-pocket-tts-int8-2026-01-26.tar.bz2",
        98_337_865,
        "f4da7c7bd465f7b91e89191487fe90504396a51d6f0bcf94d0787633e2657293",
        "sherpa-onnx-pocket-tts-int8-2026-01-26",
    ),
    "voice-clone": Model(
        "https://huggingface.co/cstr/voxcpm2-GGUF/resolve/fb5f9e6c592f86638e474b7076ac684e0491d854/voxcpm2-q8_0.gguf",
        2_827_049_792,
        "142f29c4dff1c0ad3f71d9353a03f7cbf08080bee3ab73c577c0219e4094fc4b",
    ),
}


def missing(names: list[str]) -> list[str]:
    return [name for name in names if not MODELS[name].path.exists()]


def fetch(names: list[str], progress: Callable[[int, int], None]) -> None:
    """Downloads what is not there yet. A broken download goes on from where it stopped."""
    wanted = missing(names)
    total = sum(MODELS[name].size for name in wanted)
    before = 0
    for name in wanted:
        model = MODELS[name]
        models_dir().mkdir(parents=True, exist_ok=True)
        part = models_dir() / (model.url.rsplit("/", 1)[-1] + ".part")
        try:
            _download(model, part, lambda done, before=before: progress(before + done, total))
        except OSError as error:
            raise DubError("DOWNLOAD_FAILED", f"{name}: {error}") from error
        if _digest(part) != model.sha256:
            part.unlink()
            raise DubError("DOWNLOAD_FAILED", f"{name}: the file is not the one expected")
        _place(model, part)
        before += model.size


def _download(model: Model, part: Path, progress: Callable[[int], None]) -> None:
    have = part.stat().st_size if part.exists() else 0
    if have >= model.size:
        return
    request = urllib.request.Request(model.url, headers={"User-Agent": "aov-dubbing"})
    if have:
        request.add_header("Range", f"bytes={have}-")
    with urllib.request.urlopen(request, timeout=60) as answer:
        if have and answer.status != 206:
            have = 0
        with part.open("ab" if have else "wb") as out:
            while block := answer.read(1 << 20):
                out.write(block)
                have += len(block)
                progress(have)


def _digest(path: Path) -> str:
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def _place(model: Model, part: Path) -> None:
    if not model.folder:
        part.replace(model.path)
        return
    # Unpacked aside and moved in one step, so a half-unpacked folder never counts as there.
    aside = models_dir() / f".{model.folder}"
    shutil.rmtree(aside, ignore_errors=True)
    with tarfile.open(part) as archive:
        archive.extractall(aside, filter="data")
    (aside / model.folder).replace(model.path)
    shutil.rmtree(aside, ignore_errors=True)
    part.unlink()
