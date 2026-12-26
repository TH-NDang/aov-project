"""The voices. Each turns one text into sound, after the narrator of the video or in a voice of its own."""

import io
import json
import os
import urllib.error
import urllib.request
from dataclasses import dataclass
from functools import cache
from pathlib import Path

import numpy as np
import soundfile as sf

from . import media, models
from .config import SAMPLE_RATE, DubError, password, threads, voice_url
from .models import MODELS

ENGINES = ("clone", "near", "light")
"""What a person chooses from: the narrator's voice, something near it, or a voice of its own."""
FOLLOWS = ("clone", "near")
"""Those that take after the person who speaks, who has to agree to that."""


@dataclass(frozen=True)
class Voice:
    """A model that speaks, what it is there for, and the files it needs."""

    engines: tuple[str, ...]
    languages: tuple[str, ...]
    files: tuple[str, ...]


VOICES = {
    "vieneu": Voice(("clone", "light"), ("vi",), (*models.parts_of(models.VOICE_VI), "sounds-vi")),
    "voxcpm": Voice(("clone",), ("en", "th", "id", "zh"), ("voice-clone",)),
    "pocket": Voice(("near",), ("en",), ("voice-near",)),
    "supertonic": Voice(("light",), ("en", "id"), ("voice-light",)),
}


def voice_for(engine: str, language: str) -> str:
    for name, voice in VOICES.items():
        if engine in voice.engines and language in voice.languages:
            return name
    raise DubError("NO_VOICE", f"{engine} does not speak {language}")


SPEAKERS = ("hai-dang", "truc-ly", "quang-son", "ngoc-tran", "minh-triet", "thuy-dung")
"""The ready voices of Vietnamese, a man and a woman each from the north, the middle and the south. They come with the
model; `speakers.npz` keeps these few of them."""

# How a line is said, as the voice model is told it. The screen shows the keys in Vietnamese.
MOODS = {
    "clear": "clear and confident, lively pace",
    "excited": "excited, teasing, lively pace",
    "surprised": "very surprised and excited, fast",
    "playful": "joking, playful, laughing tone",
    "calm": "calm, friendly, explaining",
    "warm": "warm, cheerful, inviting",
}


def elsewhere(voice: str) -> bool:
    return voice == "voxcpm" and bool(voice_url())


def files_for(voice: str) -> list[str]:
    return [] if elsewhere(voice) else list(VOICES[voice].files)


@cache
def blocked(voice: str) -> bool:
    """Whether Windows keeps a voice from running here: with Smart App Control on, it lets no unsigned library in. The
    other voices run on libraries it knows."""
    if os.name != "nt" or voice != "voxcpm" or elsewhere(voice):
        return False
    import crispasr

    try:
        crispasr.c_api_version(lib_path=os.environ.get("DUB_CRISPASR_LIB") or None)
    except OSError as error:
        return error.winerror == APP_CONTROL
    return False


APP_CONTROL = 4551
"""What Windows answers when its Application Control does not let a file run."""


@dataclass(frozen=True)
class Ask:
    """One line to be said."""

    text: str
    language: str
    mood: str
    seed: int
    reference: Path | None = None
    """The narrator, for a voice that follows them."""
    speaker: str = SPEAKERS[0]
    """Which of the ready voices, where there are several."""


class Voices:
    """Keeps the model of the last voice used in memory, and only that one."""

    def __init__(self) -> None:
        self._name = ""
        self._model: object = None

    def say(self, engine: str, ask: Ask) -> tuple[np.ndarray, int]:
        """Returns the sound and its sample rate."""
        name = voice_for(engine, ask.language)
        if elsewhere(name):
            return _ask_other_machine(ask)
        opened, say = {
            "voxcpm": (_open_voxcpm, _say_voxcpm),
            "pocket": (_open_pocket, _say_pocket),
            "supertonic": (_open_supertonic, _say_supertonic),
            "vieneu": (_open_vieneu, _say_vieneu),
        }[name]
        if self._name != name:
            self._model = None
            self._model = opened()
            self._name = name
        return say(self._model, ask)


def _open_voxcpm():
    from crispasr import Session

    # A build with CUDA or Vulkan is another library file; the package itself only carries the processor's.
    return Session(
        str(MODELS["voice-clone"].path),
        lib_path=os.environ.get("DUB_CRISPASR_LIB") or None,
        n_threads=threads(),
        backend="voxcpm2-tts",
    )


def _say_voxcpm(model, ask: Ask) -> tuple[np.ndarray, int]:
    if ask.reference:
        model.set_voice(str(ask.reference))
    model.set_tts_seed(ask.seed)
    # The sound keeps the inaudible mark of an AI voice that the library puts in.
    return model.synthesize(f"({MOODS[ask.mood]}){ask.text}"), model.output_sample_rate()


def _open_pocket():
    import sherpa_onnx

    folder = MODELS["voice-near"].path
    config = sherpa_onnx.OfflineTtsPocketModelConfig(
        lm_flow=str(folder / "lm_flow.int8.onnx"),
        lm_main=str(folder / "lm_main.int8.onnx"),
        encoder=str(folder / "encoder.onnx"),
        decoder=str(folder / "decoder.int8.onnx"),
        text_conditioner=str(folder / "text_conditioner.onnx"),
        vocab_json=str(folder / "vocab.json"),
        token_scores_json=str(folder / "token_scores.json"),
    )
    return sherpa_onnx.OfflineTts(
        sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(pocket=config, num_threads=threads()))
    )


def _say_pocket(model, ask: Ask) -> tuple[np.ndarray, int]:
    """The mood comes from the recording alone. Unlike the clone's, this sound has no hidden mark of an AI voice."""
    import sherpa_onnx

    config = sherpa_onnx.GenerationConfig()
    config.reference_audio, config.reference_sample_rate = sf.read(ask.reference, dtype="float32")
    config.num_steps = 5
    config.extra = {"seed": str(ask.seed)}
    made = model.generate(ask.text, config)
    return np.array(made.samples, np.float32), made.sample_rate


def _open_supertonic():
    import sherpa_onnx

    folder = MODELS["voice-light"].path
    config = sherpa_onnx.OfflineTtsSupertonicModelConfig(
        duration_predictor=str(folder / "duration_predictor.int8.onnx"),
        text_encoder=str(folder / "text_encoder.int8.onnx"),
        vector_estimator=str(folder / "vector_estimator.int8.onnx"),
        vocoder=str(folder / "vocoder.int8.onnx"),
        tts_json=str(folder / "tts.json"),
        unicode_indexer=str(folder / "unicode_indexer.bin"),
        voice_style=str(folder / "voice.bin"),
    )
    return sherpa_onnx.OfflineTts(
        sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(supertonic=config, num_threads=threads()))
    )


def _say_supertonic(model, ask: Ask) -> tuple[np.ndarray, int]:
    import sherpa_onnx

    config = sherpa_onnx.GenerationConfig()
    config.sid = 1
    config.num_steps = 10
    # It has no seed; another take is the same voice at a slightly different pace.
    config.speed = 1.0 + 0.04 * (ask.seed % 4)
    config.extra = {"lang": ask.language}
    made = model.generate(ask.text, config)
    return np.array(made.samples, np.float32), made.sample_rate


def _open_vieneu():
    from .vieneu import VieNeu
    from .vietnamese import Sounds

    return VieNeu(models.models_dir() / models.VOICE_VI, threads()), Sounds(MODELS["sounds-vi"].path)


def _say_vieneu(model, ask: Ask) -> tuple[np.ndarray, int]:
    """The mood comes from the recording alone. This sound has no hidden mark of an AI voice either."""
    from .vieneu import RATE
    from .vietnamese import spoken

    engine, sounds = model
    speaker = _narrator(engine, ask.reference) if ask.reference else _ready(ask.speaker)
    return engine.say(sounds(spoken(ask.text)), speaker, ask.seed), RATE


def _narrator(engine, recording: Path):
    return engine.follow(media.samples(recording, SAMPLE_RATE), media.samples(recording))


def _ready(speaker: str):
    from .vieneu import Speaker

    with np.load(Path(__file__).with_name("speakers.npz")) as kept:
        return Speaker(kept[f"{speaker}.print"], kept[f"{speaker}.codes"].astype(np.int64))


def _ask_other_machine(ask: Ask) -> tuple[np.ndarray, int]:
    asked = json.dumps({"text": ask.text, "lang": ask.language, "mood": ask.mood, "seed": ask.seed}).encode()
    sound = ask.reference.read_bytes() if ask.reference else b""
    request = urllib.request.Request(
        f"{voice_url()}/api/voice",
        data=len(asked).to_bytes(4, "big") + asked + sound,
        headers={"X-Dub": "voice", "X-Dub-Password": password(), "Content-Type": "application/octet-stream"},
    )
    try:
        with urllib.request.urlopen(request, timeout=600) as answer:
            return sf.read(io.BytesIO(answer.read()), dtype="float32")
    except (urllib.error.URLError, TimeoutError) as error:
        raise DubError("VOICE_MACHINE", str(error)) from error
