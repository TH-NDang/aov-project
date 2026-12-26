"""The voices. Each turns one text into sound; all but `light` follow the narrator of the video."""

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

from .config import LANGUAGES, DubError, password, threads, voice_url
from .models import MODELS


@dataclass(frozen=True)
class Engine:
    model: str
    languages: tuple[str, ...]
    follows: bool
    """Whether it takes after the person who speaks, who has to agree to that."""


ENGINES = {
    "clone": Engine("voice-clone", tuple(LANGUAGES), True),
    "near": Engine("voice-near", ("en",), True),
    "light": Engine("voice-light", ("en", "id"), False),
}

# How a line is said, as the voice model is told it. The screen shows the keys in Vietnamese.
MOODS = {
    "clear": "clear and confident, lively pace",
    "excited": "excited, teasing, lively pace",
    "surprised": "very surprised and excited, fast",
    "playful": "joking, playful, laughing tone",
    "calm": "calm, friendly, explaining",
    "warm": "warm, cheerful, inviting",
}


def models_for(engine: str) -> list[str]:
    return [] if engine == "clone" and voice_url() else [ENGINES[engine].model]


@cache
def blocked(engine: str) -> bool:
    """Whether Windows keeps a voice from running here: with Smart App Control on, it lets no unsigned library in. The
    other voices run on libraries it knows."""
    if os.name != "nt" or engine != "clone" or voice_url():
        return False
    import crispasr

    try:
        crispasr.c_api_version(lib_path=os.environ.get("DUB_CRISPASR_LIB") or None)
    except OSError as error:
        return error.winerror == APP_CONTROL
    return False


APP_CONTROL = 4551
"""What Windows answers when its Application Control does not let a file run."""


class Voices:
    """Keeps the model of the last voice used in memory, and only that one."""

    def __init__(self) -> None:
        self._name = ""
        self._model: object = None

    def say(self, engine: str, text: str, language: str, mood: str, reference: Path | None, seed: int):
        """Returns the sound and its sample rate."""
        if engine == "clone" and voice_url():
            return _ask_other_machine(text, language, mood, reference, seed)
        if self._name != engine:
            self._model = None
            self._model = {"clone": _open_clone, "near": _open_near, "light": _open_light}[engine]()
            self._name = engine
        say = {"clone": _say_clone, "near": _say_near, "light": _say_light}[engine]
        return say(self._model, text, language, mood, reference, seed)


def _open_clone():
    from crispasr import Session

    # A build with CUDA or Vulkan is another library file; the package itself only carries the processor's.
    return Session(
        str(MODELS["voice-clone"].path),
        lib_path=os.environ.get("DUB_CRISPASR_LIB") or None,
        n_threads=threads(),
        backend="voxcpm2-tts",
    )


def _say_clone(model, text: str, _language: str, mood: str, reference: Path | None, seed: int):
    if reference:
        model.set_voice(str(reference))
    model.set_tts_seed(seed)
    # The sound keeps the inaudible mark of an AI voice that the library puts in.
    return model.synthesize(f"({MOODS[mood]}){text}"), model.output_sample_rate()


def _open_near():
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


def _say_near(model, text: str, _language: str, _mood: str, reference: Path, seed: int):
    """The mood comes from the recording alone. Unlike the clone's, this sound has no hidden mark of an AI voice."""
    import sherpa_onnx

    config = sherpa_onnx.GenerationConfig()
    config.reference_audio, config.reference_sample_rate = sf.read(reference, dtype="float32")
    config.num_steps = 5
    config.extra = {"seed": str(seed)}
    made = model.generate(text, config)
    return np.array(made.samples, np.float32), made.sample_rate


def _open_light():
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


def _say_light(model, text: str, language: str, _mood: str, _reference: Path | None, seed: int):
    import sherpa_onnx

    config = sherpa_onnx.GenerationConfig()
    config.sid = 1
    config.num_steps = 10
    # It has no seed; another take is the same voice at a slightly different pace.
    config.speed = 1.0 + 0.04 * (seed % 4)
    config.extra = {"lang": language}
    made = model.generate(text, config)
    return np.array(made.samples, np.float32), made.sample_rate


def _ask_other_machine(text: str, language: str, mood: str, reference: Path | None, seed: int):
    asked = json.dumps({"text": text, "lang": language, "mood": mood, "seed": seed}).encode()
    sound = reference.read_bytes() if reference else b""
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
