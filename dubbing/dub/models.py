"""The model files: where each comes from, how big it is, and fetching it once."""

import hashlib
import shutil
import tarfile
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

from . import voxcpm_files
from .config import DubError, models_dir

SHERPA = "https://github.com/k2-fsa/sherpa-onnx/releases/download"
HUGGING = "https://huggingface.co"


@dataclass(frozen=True)
class Model:
    url: str
    size: int
    sha256: str
    folder: str = ""
    """The folder an archive unpacks to; empty for a single file."""
    beside: str = ""
    """The folder of a single file that belongs with others."""
    made: Callable[[Path, Path, Callable[[float], None]], None] | None = None
    """How a file that is no archive becomes the folder."""

    @property
    def path(self) -> Path:
        return models_dir() / (self.folder or Path(self.beside, self.file))

    @property
    def part(self) -> Path:
        """What has come of it so far."""
        return models_dir() / self.beside / f"{self.file}.part"

    @property
    def whole(self) -> Path:
        """Where an earlier version of this program kept a file that now becomes a folder."""
        return self.part.with_suffix("") if self.made else self.part

    @property
    def left(self) -> int:
        """Bytes still to be fetched."""
        there = [file.stat().st_size for file in (self.part, self.whole) if file.exists()]
        return self.size - max(there, default=0)

    @property
    def file(self) -> str:
        return self.url.rsplit("/", 1)[-1]

    @property
    def work(self) -> int:
        """How much there is to do for it, in bytes fetched: making something of a file takes time too."""
        return self.size + (self.size // 4 if self.made else 0)


def _together(folder: str, source: str, files: list[tuple[str, int, str]]) -> dict[str, Model]:
    """The files of a model that comes as several, each named by its folder and its own name."""
    made = [Model(f"{source}/{name}", size, sha256, beside=folder) for name, size, sha256 in files]
    return {f"{folder}/{model.path.name}": model for model in made}


WORDS_ABROAD = "qwen3-asr-0.6b"
VOICE_VI = "vieneu-v3-turbo"
TONGUE = "whisper-base"
_QWEN = (
    f"{HUGGING}/csukuangfj2/sherpa-onnx-qwen3-asr-0.6B-int8-2026-03-25/resolve/68818b2313fe77bd06f6a7c5068ff3ef59d02b8a"
)
_WHISPER = f"{HUGGING}/csukuangfj/sherpa-onnx-whisper-base/resolve/bb53ee204431c90d314c1cc08d28d23e5b7927cc"
_VIENEU = f"{HUGGING}/pnnbao-ump/VieNeu-TTS-v3-Turbo/resolve/b5daee790bf7f94da74232259b4d8388dd2b80a7"
_MOSS = f"{HUGGING}/OpenMOSS-Team/MOSS-Audio-Tokenizer-Nano-ONNX/resolve/ceff0d0749bfb3fa2d61149794ec6feef0d1e1ae"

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
        f"{HUGGING}/cstr/voxcpm2-GGUF/resolve/fb5f9e6c592f86638e474b7076ac684e0491d854/voxcpm2-q8_0.gguf",
        2_827_049_792,
        "142f29c4dff1c0ad3f71d9353a03f7cbf08080bee3ab73c577c0219e4094fc4b",
        "voxcpm2",
        made=voxcpm_files.turn,
    ),
    "voice-clone-words": Model(
        f"{HUGGING}/openbmb/VoxCPM2/resolve/7936080b41163874f38610f46f438e2c0757f9fd/tokenizer.json",
        3_676_772,
        "f8984687e4a92a3503d521396d454b7d68e9fdaab2a0288eb3536c7c1aa4bc20",
        beside="voxcpm2-words",
    ),
    **_together(
        TONGUE,
        _WHISPER,
        [
            ("base-encoder.int8.onnx", 29_120_534, "0b8fb1304b6109976038efff5ace81720e00386f3ff6b54ee8c75291ca0a1e11"),
            ("base-decoder.int8.onnx", 130_672_026, "9759d217388a01b3a4c7c15533201067b48ae819c4daafc8624e64b9409dc02d"),
        ],
    ),
    **_together(
        WORDS_ABROAD,
        _QWEN,
        [
            ("conv_frontend.onnx", 44_148_281, "d22dc4423e0940e49884e903d2ea2f7e5567c14fc1aed97e4e26d6b8f208ef9e"),
            ("encoder.int8.onnx", 182_491_662, "60748d3e6744a57c9c91e1b17424a6c2990567e8adceb0783940c03ed98fa9d9"),
            ("decoder.int8.onnx", 755_914_231, "4f6885be5959ae26af3089d38ee7972c5fafbeeb1cf8d5e76eab6d8b61ca5771"),
        ],
    ),
    **_together(
        f"{WORDS_ABROAD}/tokenizer",
        f"{_QWEN}/tokenizer",
        [
            ("merges.txt", 1_671_853, "8831e4f1a044471340f7c0a83d7bd71306a5b867e95fd870f74d0c5308a904d5"),
            ("tokenizer_config.json", 12_487, "4942d005604266809309cabc9f4e9cb89ce855d59b14681fdc0e1cc62ea26c4c"),
            ("vocab.json", 2_776_833, "ca10d7e9fb3ed18575dd1e277a2579c16d108e32f27439684afa0e10b1440910"),
        ],
    ),
    **_together(
        VOICE_VI,
        f"{_VIENEU}/onnx_update",
        [
            ("config.json", 2_152, "17d89d414ee302a82db7b330bf57b4cdf8541569392119c81f552178cafcb79b"),
            ("tokenizer.json", 22_320, "6cc6bcbe380b8c37bd9f2514e37c5dfa3e00e122c6e3125dae5c4afe48e39158"),
            ("vieneu_prefill.onnx", 324_499, "27f8b064f6b57b5448e95d095f1959588c005d614678045c2b97ecccf3b7a0f7"),
            ("vieneu_decode_step.onnx", 306_134, "bedc379cea61ea5d616312750d95ad3924e055856662d19187a889a5edc24ceb"),
            (
                "vieneu_acoustic_cached.onnx",
                7_207_223,
                "f631e3387c788c3d8b9a5ac5df94952af5bc4c4d1049ff8a751e76a246fff2d4",
            ),
            ("vieneu_v3_heads.npz", 52_219_622, "fb22484baa424bbb775133a6e5f0d00d6299b2b256fbe3312a864b85b9aed01e"),
            (
                "vieneu_backbone_shared.data",
                415_319_040,
                "c7c072193db33d0542457e2612c7272c44c4279d1cafaf0aa4c379964911db2f",
            ),
        ],
    ),
    **_together(
        VOICE_VI,
        _VIENEU,
        [("speaker_encoder.onnx", 28_303_423, "a6ac6a63997761ae2997373e2ee1c47040854b4b759ea41ec48e4e42df0f4d73")],
    ),
    **_together(
        VOICE_VI,
        _MOSS,
        [
            (
                "codec_browser_onnx_meta.json",
                17_036,
                "3e291c883bb7d11ff2fe8e964e3e495519760358859f35c951254c7741592731",
            ),
            (
                "moss_audio_tokenizer_encode.onnx",
                815_775,
                "eadea4a645abdcf98714c7aead122ee2ce7da6e080f9f80b977cd1ca8e19473a",
            ),
            (
                "moss_audio_tokenizer_encode.data",
                44_507_136,
                "aa751265b2bab2887eac224484546b194875aa7494b607115439b3dc6b228a2c",
            ),
            (
                "moss_audio_tokenizer_decode_step.onnx",
                351_400,
                "9527c86a29e1837edec1f74db57d5eeaadb3a715af3382703566460afed25855",
            ),
            (
                "moss_audio_tokenizer_decode_shared.data",
                44_198_912,
                "e69d52e0f4e84ca27850557ee54face46632d3a5a16c89bd246c7c408466dcad",
            ),
        ],
    ),
    # Its list of words is all that is used of it: Windows refuses the library.
    "sounds-vi": Model(
        "https://files.pythonhosted.org/packages/2a/29/3bd81e1c639266a86b5749cb812867d5ddeb42876fd933abf23f91dee934/"
        "sea_g2p-0.13.1.tar.gz",
        29_866_732,
        "324b93f0ca7782ec796e521ba74c80423e76844d9ea5ca9d30f15e8b538665bc",
        "sea_g2p-0.13.1",
    ),
}


def parts_of(folder: str) -> list[str]:
    """The names of the files that make up one model."""
    return [name for name in MODELS if name.startswith(f"{folder}/")]


def missing(names: list[str]) -> list[str]:
    return [name for name in names if not MODELS[name].path.exists()]


def fetch(names: list[str], progress: Callable[[int, int], None]) -> None:
    """Downloads what is not there yet. A broken download goes on from where it stopped."""
    wanted = missing(names)
    total = sum(MODELS[name].work for name in wanted)
    before = 0
    for name in wanted:
        model = MODELS[name]
        part = model.part
        part.parent.mkdir(parents=True, exist_ok=True)
        if model.whole.exists():
            model.whole.replace(part)
        try:
            _download(model, part, lambda done, before=before: progress(before + done, total))
        except OSError as error:
            raise DubError("DOWNLOAD_FAILED", f"{name}: {error}") from error
        if _digest(part) != model.sha256:
            part.unlink()
            raise DubError("DOWNLOAD_FAILED", f"{name}: the file is not the one expected")
        fetched = before + model.size
        made = model.work - model.size
        _place(model, part, lambda share, start=fetched, more=made: progress(round(start + share * more), total))
        before += model.work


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


def _place(model: Model, part: Path, progress: Callable[[float], None]) -> None:
    if not model.folder:
        part.replace(model.path)
        return
    # Unpacked aside and moved in one step, so a half-unpacked folder never counts as there.
    aside = models_dir() / f".{model.folder}"
    shutil.rmtree(aside, ignore_errors=True)
    if model.made:
        model.made(part, aside / model.folder, progress)
    else:
        with tarfile.open(part) as archive:
            archive.extractall(aside, filter="data")
    (aside / model.folder).replace(model.path)
    shutil.rmtree(aside, ignore_errors=True)
    part.unlink()
