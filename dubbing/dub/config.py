"""Where things live and what this machine was told. Everything comes from the environment."""

import os
import shutil
from pathlib import Path

LANGUAGES = {
    "vi": "Vietnamese",
    "en": "English",
    "th": "Thai",
    "id": "Indonesian",
    "zh": "Traditional Chinese (Taiwan)",
}
"""What a video can be in, and what it can be dubbed into."""
UNSPACED = ("th", "zh")
"""Languages that write their words without spaces between them."""
SAMPLE_RATE = 48_000
KEY = "ANTHROPIC_API_KEY"


class DubError(Exception):
    """A failure the screen explains in its own words, found by its code."""

    def __init__(self, code: str, detail: str = ""):
        super().__init__(detail or code)
        self.code = code
        self.detail = detail


def read_env_files() -> None:
    """Fills in what the environment lacks from the `.env` beside the program, then from the one in its home."""
    for file in (Path(__file__).resolve().parents[1] / ".env", home() / ".env"):
        if not file.is_file():
            continue
        for line in file.read_text(encoding="utf-8-sig").splitlines():
            name, equals, value = line.partition("=")
            if equals and not name.lstrip().startswith("#"):
                os.environ.setdefault(name.strip(), value.strip().strip("\"'"))


def keep_key(key: str) -> None:
    """Writes the Claude key into the `.env` of the program's home, in the place of the one before it."""
    file = home() / ".env"
    lines = file.read_text(encoding="utf-8-sig").splitlines() if file.is_file() else []
    kept = [line for line in lines if line.partition("=")[0].strip() != KEY]
    file.touch(mode=0o600)
    file.write_text("\n".join([*kept, f"{KEY}={key}", ""]), encoding="utf-8")
    os.environ[KEY] = key


def home() -> Path:
    return Path(os.environ.get("DUB_HOME") or Path.home() / ".dub").expanduser()


def projects_dir() -> Path:
    return home() / "projects"


def models_dir() -> Path:
    return Path(os.environ.get("DUB_MODELS") or home() / "models").expanduser()


def threads() -> int:
    """Half of the logical processors, so the machine stays usable while it works."""
    return int(os.environ.get("DUB_THREADS") or max(2, min(8, (os.cpu_count() or 4) // 2)))


def tool(name: str) -> str:
    path = os.environ.get(f"DUB_{name.upper()}") or shutil.which(name)
    if not path:
        raise DubError("NO_FFMPEG", f"{name} is not installed")
    return path


def password() -> str:
    return os.environ.get("DUB_PASSWORD", "")


def voice_url() -> str:
    """Another machine running this program with a graphics card, which speaks for this one."""
    return os.environ.get("DUB_VOICE_URL", "").rstrip("/")


def translate_model() -> str:
    return os.environ.get("DUB_TRANSLATE_MODEL") or "claude-opus-5-6"
