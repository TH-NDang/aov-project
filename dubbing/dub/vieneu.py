"""VieNeu-TTS v3 Turbo, which says Vietnamese with English words in it, after a recording or with a voice of its own.

Its own package brings libraries that Smart App Control on Windows refuses, so its model is run here on ONNX Runtime
alone. What happens is what the package does (Apache 2.0, github.com/pnnbao97/VieNeu-TTS): the sounds of the text and
the recording go in, out come twelve and a half frames a second of codes, and the codes become sound."""

import json
from collections import Counter, deque
from dataclasses import dataclass
from functools import cached_property
from pathlib import Path

import numpy as np
import onnxruntime as ort

RATE = 48_000
FRAME = 3840
"""Samples in one frame of codes."""
LONGEST = 8
"""Seconds of a recording it was made to follow."""
AT_ONCE = 25
"""Frames made into sound in one go."""
HEAT, LIKELIEST, SHARE = 0.8, 25, 0.95
AGAIN, WINDOW = 1.2, 64
"""How much less likely a code becomes that was among the last so many."""


@dataclass(frozen=True)
class Speaker:
    print: np.ndarray
    """What sets the voice apart, 192 numbers."""
    codes: np.ndarray
    """The recording itself, frame by frame."""


class VieNeu:
    def __init__(self, folder: Path, threads: int):
        self.folder = folder
        self._threads = threads

        shape = json.loads((folder / "config.json").read_text(encoding="utf-8"))
        self.books, self.layers = shape["n_vq"], shape["num_hidden_layers"]
        self.heads, self.size = shape["local_num_attention_heads"], shape["hidden_size"]
        self.empty = shape["audio_pad_token_id"]
        self.style, self.slot = shape["default_style_token_id"], shape["audio_ref_slot_token_id"]
        self.text = shape["text_prompt_start_token_id"], shape["text_prompt_end_token_id"]
        self.speech = shape["speech_generation_start_token_id"], shape["speech_generation_end_token_id"]

        from tokenizers import Tokenizer

        self._pieces = Tokenizer.from_file(str(folder / "tokenizer.json"))
        with np.load(folder / "vieneu_v3_heads.npz") as kept:
            self._tables = {name: kept[name].astype(np.float32) for name in kept.files}
        self._begin = self._open("vieneu_prefill.onnx", big=True)
        self._next = self._open("vieneu_decode_step.onnx", big=True)
        self._codes_of_frame = self._open("vieneu_acoustic_cached.onnx")
        self._sound = self._open("moss_audio_tokenizer_decode_step.onnx")
        self._sound_state = json.loads((folder / "codec_browser_onnx_meta.json").read_text(encoding="utf-8"))[
            "streaming_decode"
        ]

    def _open(self, name: str, big: bool = False) -> ort.InferenceSession:
        options = ort.SessionOptions()
        options.intra_op_num_threads = self._threads
        options.inter_op_num_threads = 1
        # Each question is of another length, and the arena would keep the memory of the longest of them all.
        options.enable_cpu_mem_arena = False
        options.add_session_config_entry("session.intra_op.allow_spinning", "0")
        if big:
            # Both of the big ones read the same 400 MB. Left as they are, they stay in the file and are there once;
            # laid out for speed they are there twice, and a second of sound takes only a twentieth less time.
            options.add_session_config_entry("session.disable_prepacking", "1")
        return ort.InferenceSession(str(self.folder / name), options, providers=["CPUExecutionProvider"])

    @cached_property
    def _listen(self) -> ort.InferenceSession:
        return self._open("moss_audio_tokenizer_encode.onnx")

    @cached_property
    def _tell_apart(self) -> ort.InferenceSession:
        return self._open("speaker_encoder.onnx")

    def follow(self, recording: np.ndarray, low: np.ndarray) -> Speaker:
        """The voice of a recording, given at 48 kHz and at 16 kHz."""
        recording, low = recording[: LONGEST * RATE], low[: LONGEST * 16_000]
        frames = -(-len(recording) // FRAME)
        whole = np.zeros((1, 2, frames * FRAME), np.float32)
        whole[0, :, : len(recording)] = recording
        codes = self._listen.run(None, {"waveform": whole, "input_lengths": np.array([whole.shape[-1]], np.int32)})[0]
        found = self._tell_apart.run(None, {"input": mel(low)[None]})[0]
        return Speaker(found[0], codes[0][:frames].astype(np.int64))

    def say(self, sounds: str, speaker: Speaker, seed: int) -> np.ndarray:
        luck = np.random.default_rng(seed)
        voice = self._anchor(speaker.print)
        asked = [self.style, self.text[0], *self._pieces.encode(sounds, add_special_tokens=False).ids, self.text[1]]
        rows = np.full((len(asked) + len(speaker.codes), self.books + 1), self.empty, np.int64)
        rows[: len(asked), 0] = asked
        rows[len(asked) :, 0] = self.slot
        rows[len(asked) :, 1:] = speaker.codes

        hidden, *past = self._begin.run(None, {"inputs_embeds": self._embedded(rows, voice)})
        hidden = hidden[:, -1]
        said = [_Lately() for _ in range(self.books)]
        frames: list[list[int]] = []
        # Now and then it does not find the end and goes on with words of its own.
        for at in range(24 + 2 * len(sounds)):
            codes, ends = self._frame(hidden, said, luck)
            frames.append(codes)
            if ends:
                break
            row = np.array([[self.speech[0], *codes]], np.int64)
            asks = {"inputs_embeds": self._embedded(row, voice), "position_ids": np.array([[len(rows) + at]])}
            hidden, *past = self._next.run(None, asks | self._remembered(past, self.layers))
            hidden = hidden[:, 0]
        return self._as_sound(np.array(frames, np.int32))

    def _anchor(self, found: np.ndarray) -> np.ndarray:
        table = self._tables
        value = found @ table["xvec_w"].T + table["xvec_b"]
        value = (value - value.mean()) / np.sqrt(value.var() + float(table["xvec_ln_eps"]))
        return value * table["xvec_ln_w"] + table["xvec_ln_b"]

    def _embedded(self, rows: np.ndarray, voice: np.ndarray) -> np.ndarray:
        value = self._tables["text_emb"][rows[:, 0]] + voice
        for book in range(self.books):
            codes = rows[:, book + 1]
            there = codes != self.empty
            value[there] += self._tables["audio_emb"][book][codes[there]]
        return value[None].astype(np.float32)

    @staticmethod
    def _remembered(past: list[np.ndarray], layers: int) -> dict[str, np.ndarray]:
        return {f"past_{'kv'[i // layers]}_{i % layers}": value for i, value in enumerate(past)}

    def _frame(self, hidden: np.ndarray, said: list["_Lately"], luck: np.random.Generator) -> tuple[list[int], bool]:
        """The codes of one frame, each following from those before it, and whether it is the last frame."""
        nothing = np.zeros((1, self.heads, 0, self.size // self.heads), np.float32)
        past = [nothing, nothing]
        given = np.stack([hidden[0], self._tables["text_emb"][self.speech[0]]])
        codes: list[int] = []
        ends = False
        for book in range(self.books):
            places = np.arange(len(given), dtype=np.int64)[None] + (book + 1 if book else 0)
            asks = {"token_emb": given[None].astype(np.float32), "position_ids": places}
            out, *past = self._codes_of_frame.run(None, asks | self._remembered(past, 1))
            if not book:
                ends = int((out[0, 0] @ self._tables["text_emb"].T).argmax()) == self.speech[1]
            table = self._tables["audio_emb"][book]
            codes.append(_drawn(out[0, -1] @ table.T, said[book], luck))
            given = table[codes[-1]][None]
        return codes, ends

    def _as_sound(self, frames: np.ndarray) -> np.ndarray:
        shapes = self._sound_state
        state = {one["input_name"]: np.zeros(one["shape"], np.int32) for one in shapes["transformer_offsets"]}
        goes_on = {one["output_name"]: one["input_name"] for one in shapes["transformer_offsets"]}
        for one in shapes["attention_caches"]:
            state[one["offset_input_name"]] = np.zeros(one["offset_shape"], np.int32)
            state[one["cached_keys_input_name"]] = np.zeros(one["cache_shape"], np.float32)
            state[one["cached_values_input_name"]] = np.zeros(one["cache_shape"], np.float32)
            state[one["cached_positions_input_name"]] = np.full(one["positions_shape"], -1, np.int32)
            for part in ("offset", "cached_keys", "cached_values", "cached_positions"):
                goes_on[one[f"{part}_output_name"]] = one[f"{part}_input_name"]
        names = [out.name for out in self._sound.get_outputs()]
        parts = []
        for at in range(0, len(frames), AT_ONCE):
            some = frames[at : at + AT_ONCE][None]
            lengths = np.array([some.shape[1]], np.int32)
            made = self._sound.run(None, {"audio_codes": some, "audio_code_lengths": lengths} | state)
            made = dict(zip(names, made, strict=True))
            state = {goes_on[name]: value for name, value in made.items() if name in goes_on}
            parts.append(made["audio"][0].mean(0)[: int(made["audio_lengths"][0])])
        return np.concatenate(parts).astype(np.float32)


class _Lately:
    """The codes of the last frames of one book."""

    def __init__(self) -> None:
        self._order: deque[int] = deque()
        self._count: Counter[int] = Counter()

    def add(self, code: int) -> None:
        self._order.append(code)
        self._count[code] += 1
        if len(self._order) > WINDOW:
            old = self._order.popleft()
            self._count[old] -= 1
            if not self._count[old]:
                del self._count[old]

    def __iter__(self):
        return iter(self._count)


def _drawn(likely: np.ndarray, lately: _Lately, luck: np.random.Generator) -> int:
    """One code by chance, from the likeliest few."""
    before = list(lately)
    likely[before] = np.where(likely[before] < 0, likely[before] * AGAIN, likely[before] / AGAIN)
    few = np.argpartition(likely, -LIKELIEST)[-LIKELIEST:]
    few = few[np.argsort(-likely[few])]
    share = np.exp((likely[few] - likely[few[0]]) / HEAT)
    share /= share.sum()
    share[np.cumsum(share) - share >= SHARE] = 0
    code = int(luck.choice(few, p=share / share.sum()))
    lately.add(code)
    return code


def mel(sound: np.ndarray) -> np.ndarray:
    """How loud each of 80 bands is, a hundred times a second, the way Kaldi measures it and the speaker model learned
    it: from sound at 16 kHz, less the average of each band."""
    size, step, reach = 400, 160, 512
    if len(sound) < size:
        sound = np.pad(sound, (0, size - len(sound)))
    frames = np.lib.stride_tricks.sliding_window_view(sound, size)[::step].astype(np.float64)
    frames = frames - frames.mean(1, keepdims=True)
    frames = np.concatenate([frames[:, :1] * 0.03, frames[:, 1:] - 0.97 * frames[:, :-1]], axis=1)
    frames *= (0.5 - 0.5 * np.cos(2 * np.pi * np.arange(size) / (size - 1))) ** 0.85
    power = np.abs(np.fft.rfft(frames, reach)[:, : reach // 2]) ** 2

    def heard(hertz: np.ndarray | float) -> np.ndarray:
        return 1127 * np.log1p(np.asarray(hertz) / 700)

    edges = np.linspace(heard(20), heard(8000), 82)
    at = heard(np.arange(reach // 2) * 16_000 / reach)
    rises = (at - edges[:-2, None]) / (edges[1:-1] - edges[:-2])[:, None]
    falls = (edges[2:, None] - at) / (edges[2:] - edges[1:-1])[:, None]
    bands = np.log(np.maximum(power @ np.clip(np.minimum(rises, falls), 0, None).T, np.finfo(np.float32).eps))
    return (bands - bands.mean(0)).astype(np.float32)
