import io
import json
import os
import struct
import sys
import threading
import zipfile
from http.server import BaseHTTPRequestHandler, HTTPServer
from types import SimpleNamespace

import numpy as np
import pytest
import soundfile as sf

from dub import (
    claude,
    config,
    costs,
    fit,
    listen,
    models,
    names,
    split,
    tongue,
    translate,
    vietnamese,
    voice,
    voxcpm,
    voxcpm_files,
)
from dub.config import SAMPLE_RATE, DubError
from dub.models import Model
from dub.work import Work, srt


def test_how_a_line_fits():
    lines = [{"start": 1.0, "end": 2.0}, {"start": 3.0, "end": 4.0}]
    assert fit.slot(lines, 0, 10) == pytest.approx(1.88)
    assert fit.slot(lines, 1, 10) == 7
    assert fit.rate(1.5, 2) == 1
    assert fit.rate(2.2, 2) == 1.1
    assert fit.rate(9, 2) == fit.LIMIT


@pytest.mark.parametrize(
    ("lasts", "said", "kept"),
    [
        ([2.0], ["long"], 0),
        ([2.4, 2.2], ["long", "long"], 1),
        # The same words once more are no use. The first short take is dropped: it was no shorter than the long one.
        ([3.0, None, 1.9], ["long", "short", "short"], 1),
        ([2.4, None, None, None], ["long", "long", "short", "short"], 0),
    ],
)
def test_how_often_a_line_is_said(tmp_path, monkeypatch, lasts, said, kept):
    asked, changes = [], []

    class Voices:
        def say(self, _engine, ask):
            asked.append(ask)
            lasting = lasts[len(asked) - 1]
            return np.full(int(24_000 * (lasting or 0)), 0.1, np.float32), 24_000

    monkeypatch.setattr(voice, "Voices", Voices)
    monkeypatch.setattr("dub.media.tidy_take", lambda sound, rate: np.repeat(sound, SAMPLE_RATE // rate))
    task = {"lang": "en", "engine": "clone", "speaker": "truc-ly", "again": False}
    dub = {"text": "the longer words", "other": "short words"}
    Work(lambda _kind, **what: changes.append(what))._say_line(task, tmp_path, "a", dub, 2.0, None)
    assert [ask.text for ask in asked] == [dub["text"] if one == "long" else dub["other"] for one in said]
    assert [ask.useless for ask in asked][:2] == [float("inf"), lasts[0] + 0.5][: len(asked)]
    assert [change["pick"] for change in changes].count(True) == kept + 1
    assert len(list(tmp_path.iterdir())) == len([lasting for lasting in lasts if lasting])


def test_lines_from_speech():
    assert listen.joined([(0, 1), (1.2, 2), (3, 5)]) == [(0, 2), (3, 5)]
    # The short one in the middle goes to the nearer side; a short one far from both stays alone.
    assert listen.joined([(0, 3), (3.7, 4.6), (5.0, 8), (10, 11)]) == [(0, 3), (3.7, 8), (10, 11)]
    assert listen.joined([(0, 10.5), (11, 12)]) == [(0, 10.5), (11, 12)]
    starts = [i * 0.5 + (2 if i > 11 else 0) for i in range(24)]
    parts = listen.cut_long([(f"w{i}", start, start + 0.4) for i, start in enumerate(starts)])
    assert [listen.as_line(part, "vi")["text"].split()[-1] for part in parts] == ["w11", "w23"]
    assert listen.as_line(parts[1], "vi")["start"] == starts[12]


def test_a_long_run_is_cut_where_it_is_quiet():
    sound = np.ones(16 * 16_000, np.float32)
    sound[int(7.2 * 16_000) : int(7.4 * 16_000)] = 0.01
    first, second = listen.cut_run(sound, (1.0, 15.0))
    assert (first[0], second[1]) == (1.0, 15.0)
    assert 7.2 < first[1] == second[0] < 7.4
    assert listen.cut_run(sound, (1.0, 11.0)) == [(1.0, 11.0)]


def test_words_without_times_are_laid_over_the_speech():
    said = listen.spread(listen.parts_of("Hi there. It is 100 now", "en"), [(1.0, 2.0), (3.0, 5.0)])
    assert [word for word, _, _ in said] == ["Hi", "there.", "It", "is", "100", "now"]
    # The pause falls where the sentence ends, though by length alone it would come later.
    assert said[1][2] == 2.0
    assert said[2][1] == 3.0
    assert said[-1][2] == 5.0
    assert said[4][2] - said[4][1] > said[5][2] - said[5][1]


@pytest.mark.parametrize(
    ("pieces", "guess", "listened"),
    [
        ([{"vi": 0.9, "km": 0.02}] * 8, ("vi", True), 2),
        # The game alone sounds a little like English; the voice that comes later counts for more.
        ([{"en": 0.15}, {"en": 0.15}, {"id": 0.6, "ms": 0.3}, {"ms": 0.8, "en": 0.1}] * 2, ("id", True), 8),
        ([{"th": 0.5, "zh": 0.4}] * 8, ("th", False), 8),
        ([{"en": 0.02}] * 8, (None, False), 8),
        ([{"ja": 0.9, "en": 0.05}] * 8, (None, False), 2),
    ],
)
def test_the_language_of_a_video(monkeypatch, pieces, guess, listened):
    heard = []

    class Ears:
        def __init__(self, _folder):
            self.left = iter(pieces)

        def languages(self, sound):
            heard.append(sound)
            return next(self.left)

    monkeypatch.setattr(tongue, "Ears", Ears)
    monkeypatch.setattr(tongue.media, "probe", lambda _video: {"duration": 600})
    monkeypatch.setattr(tongue.media, "samples", lambda _video, _rate, start, _seconds: start)
    told = tongue.recognise(None, lambda *_: None)
    assert ((told["spoken"], told["sure"]), len(heard)) == (guess, listened)


def test_where_the_language_is_listened_for():
    assert tongue.places(12) == [0]
    assert tongue.places(46) == [2, 14]
    whole = tongue.places(600)
    assert len(whole) == 8 and (min(whole), max(whole)) == (30, 540)
    assert whole == sorted(whole, key=lambda start: abs(start - 285))


def test_sound_as_whisper_reads_it():
    tone = np.sin(2 * np.pi * 1000 * np.arange(5 * 16_000) / 16_000).astype(np.float32)
    seen = tongue.spectrum(tone)
    assert (seen.shape, seen.dtype) == ((80, 3000), np.float32)
    assert seen[:, 100].argmax() == 26  # 1 kHz among the 80 pitches
    assert seen[:, 2000].max() == seen.min()


def test_languages_without_spaces_come_in_pieces():
    assert listen.parts_of("先抓Nakroth，再打龍。", "zh") == ["先抓Nakroth，", "再打龍。"]
    thai = listen.parts_of("น้ำเปล่าที่นี่", "th")
    assert "".join(thai) == "น้ำเปล่าที่นี่"
    assert not any(part[0] in "\u0e31\u0e34\u0e35\u0e48\u0e49" for part in thai)
    assert listen.as_line([("再打", 0, 1), ("龍。", 1, 2)], "zh")["text"] == "再打龍。"


def test_a_split_goes_on_where_it_was_broken_off(tmp_path, monkeypatch):
    rate = split.RATE
    sound = np.random.default_rng(1).uniform(-0.4, 0.4, (30 * rate, 2))
    sf.write(tmp_path / "whole.wav", sound, rate, subtype="FLOAT")
    windows, last = [], [3]

    def half(spectrum):
        """A model that hears half of everything as the voice, and gives out in the middle."""
        windows.append(spectrum.shape)
        if len(windows) == last[0]:
            raise RuntimeError("out of power")
        return spectrum / 2

    monkeypatch.setattr(split, "load", lambda: half)
    voice, bed = tmp_path / "voice.wav", tmp_path / "bed.wav"
    with pytest.raises(RuntimeError):
        split.separate(tmp_path / "whole.wav", voice, bed, lambda *_: None)
    assert not voice.exists()

    last[0] = 0
    split.separate(tmp_path / "whole.wav", voice, bed, lambda *_: None)
    assert windows == [(1, 4, 3072, 256)] * 7  # two, the one that failed, and the other four
    assert sf.info(voice).duration == sf.info(bed).duration == 30
    # The highest pitch is not heard by the model, so the two halves differ by a hair.
    assert np.allclose(sf.read(voice)[0], sound.mean(axis=1) / 2, atol=0.01)
    assert np.allclose(sf.read(bed)[0], sound / 2, atol=0.02)
    assert not list(tmp_path.glob("*.pcm"))


@pytest.mark.parametrize(
    ("written", "said"),
    [
        ("AIC 2026", "ây ai xi hai không hai sáu"),
        ("S4 2026, đội FPT thắng 3-0", "ét bốn hai không hai sáu, đội ép pê tê thắng ba không"),
        ("chiêu 3-2 ở 15:30", "chiêu ba hai ở mười lăm phút ba mươi"),
        ("tăng 10-15% dame", "tăng mười đến mười lăm phần trăm dame"),
        ("4.500 vàng, 1,5 giây", "bốn nghìn năm trăm vàng, một phẩy năm giây"),
        ("105, 21, 24, 1.000.000", "một trăm linh năm, hai mươi mốt, hai mươi tư, một triệu"),
        ("Q&A BO7 x2!", "kiu en ây bê ô bảy nhân hai!"),
        ("GAM và BOOM lên OK", "GAM và BOOM lên ô kê"),
    ],
)
def test_how_numbers_and_short_names_are_said(written, said):
    assert vietnamese.spoken(written) == said


def words_file(folder, one: dict[str, str], both: dict[str, tuple[str, str]]):
    """A list of words laid out as SEA-G2P does: numbers of texts, the texts, and two tables in order."""
    texts = sorted({*one, *one.values(), *both, *(said for pair in both.values() for said in pair)}, key=str.encode)
    offsets, whole = [], b""
    for text in texts:
        offsets.append(len(whole))
        whole += text.encode() + b"\0"
    number = {text: index for index, text in enumerate(texts)}
    rows = [[number[word], number[one[word]]] for word in sorted(one, key=str.encode)]
    rows_both = [[number[word], *map(number.get, both[word])] for word in sorted(both, key=str.encode)]
    at = 48 + len(whole)
    head = [2, len(texts), len(rows), len(rows_both), at, at + 4 * len(texts)]
    head.append(head[-1] + 8 * len(rows))
    numbers = [*offsets, *(value for row in [*rows, *rows_both] for value in row)]
    (folder / "python/sea_g2p").mkdir(parents=True)
    (folder / "src/lang/en").mkdir(parents=True)
    (folder / "src/lang/en/top_words.rs").write_text('["home", "tune"]')
    (folder / "python/sea_g2p/sea_g2p.bin").write_bytes(
        b"SEAP" + struct.pack("<7I", *head).ljust(44, b"\0") + whole + struct.pack(f"<{len(numbers)}I", *numbers)
    )


def test_how_words_sound(tmp_path):
    words_file(
        tmp_path,
        {"anh": "ˈan", "đi": "ɗˈi", "combat": "<en>kˈɑːmbæt", "vin": "<en>vˈɪn", "homes": "<en>hˈoʊmz", "b": "bˈe"},
        {"top": ("tˈɔp", "<en>tˈɑːp"), "do": ("zˈɔ", "<en>dˈuː")},
    )
    sounds = vietnamese.Sounds(tmp_path)
    # A word of both languages is said as the nearest word that only one of them has.
    assert sounds("Anh đi top") == "ˈan ɗˈi tˈɔp."
    assert sounds("combat top, anh!") == "kˈɑːmbæt tˈɑːp, ˈan!"
    assert sounds("Vinhomes?") == "vˈɪn hˈoʊmz?"
    assert sounds("anh (bb) …") == "ˈan bˈebˈe."


def test_subtitles():
    assert srt([(3661.5, 3662.25, "Hi")]) == "1\n01:01:01,500 --> 01:01:02,250\nHi\n"


@pytest.fixture
def server():
    """A small web server; the test says how it answers."""

    class Answer(BaseHTTPRequestHandler):
        def do_GET(self):
            self.server.answer(self)

        do_POST = do_GET

        def log_message(self, *_):
            pass

    web = HTTPServer(("127.0.0.1", 0), Answer)
    threading.Thread(target=web.serve_forever, daemon=True).start()
    web.address = f"http://127.0.0.1:{web.server_port}"
    yield web
    web.shutdown()


def test_a_download_goes_on_where_it_stopped(server, tmp_path, monkeypatch):
    monkeypatch.setenv("DUB_MODELS", str(tmp_path))
    content = np.random.default_rng(1).bytes(3_000_000)
    asked = []

    def answer(request):
        asked.append(request.headers.get("Range"))
        start = int((asked[-1] or "bytes=0-")[6:-1])
        request.send_response(206 if asked[-1] else 200)
        request.end_headers()
        request.wfile.write(content[start:])

    server.answer = answer
    import hashlib

    model = Model(f"{server.address}/voice.bin", len(content), hashlib.sha256(content).hexdigest())
    monkeypatch.setitem(models.MODELS, "test", model)
    (tmp_path / "voice.bin.part").write_bytes(content[:1_000_000])
    models.fetch(["test"], lambda done, total: None)
    assert asked == ["bytes=1000000-"]
    assert model.path.read_bytes() == content
    assert models.missing(["test"]) == []

    # A file that belongs with others keeps what has come of it beside them.
    small = Model(f"{server.address}/config.json", len(content), model.sha256, beside="some-voice")
    monkeypatch.setitem(models.MODELS, "some-voice/config.json", small)
    models.fetch(models.parts_of("some-voice"), lambda done, total: None)
    assert (tmp_path / "some-voice" / "config.json").read_bytes() == content

    # A file that has to be made into something else: an earlier version kept it as it is, and it is not fetched again.
    def turned(file, folder, progress):
        folder.mkdir(parents=True)
        (folder / "half").write_bytes(file.read_bytes()[: len(content) // 2])
        progress(0.5)

    news = []
    made = Model(f"{server.address}/big.bin", len(content), model.sha256, "big", made=turned)
    monkeypatch.setitem(models.MODELS, "big", made)
    assert made.left == len(content)
    (tmp_path / "big.bin").write_bytes(content)
    assert made.left == 0
    models.fetch(["big"], lambda done, total: news.append(done / total))
    assert len(asked) == 2
    assert [file.name for file in made.path.iterdir()] == ["half"]
    assert not (tmp_path / "big.bin").exists() and not made.part.exists()
    assert news == [0.9]

    monkeypatch.setitem(models.MODELS, "wrong", Model(f"{server.address}/other.bin", len(content), "0" * 64))
    with pytest.raises(DubError) as failed:
        models.fetch(["wrong"], lambda done, total: None)
    assert failed.value.code == "DOWNLOAD_FAILED"
    assert not (tmp_path / "other.bin.part").exists()


def test_the_cloning_voice_is_made_from_its_file():
    luck = np.random.default_rng(1)
    weight = luck.standard_normal((4, 128), np.float32)
    scale = np.abs(weight.reshape(-1, 32)).max(1) / 127
    blocks = np.empty(16, np.dtype([("scale", "<f2"), ("numbers", "i1", 32)]))
    blocks["scale"], blocks["numbers"] = scale, np.rint(weight.reshape(-1, 32) / scale[:, None])
    points, length = luck.standard_normal((2, 3, 5), np.float32), np.array([[[2.0]], [[3.0]]], np.float32)
    tensors = [
        ("a.weight", 8, (4, 128), blocks),
        ("b.weight_v", 0, points.shape, points),
        ("b.weight_g", 0, (2, 1, 1), length),
    ]

    def text(value):
        return struct.pack("<Q", len(value)) + value.encode()

    head, body = b"GGUF" + struct.pack("<IQQ", 3, len(tensors), 1) + text("layers") + struct.pack("<II", 4, 28), b""
    for name, kind, shape, values in tensors:
        body += bytes(-len(body) % 32)
        head += text(name) + struct.pack(f"<I{len(shape)}QIQ", len(shape), *shape[::-1], kind, len(body))
        body += values.tobytes()
    source = voxcpm_files.Source(io.BytesIO(head + bytes(-len(head) % 32) + body))
    assert source.facts == {"layers": 28}
    make = voxcpm_files.Maker(source)

    assert make("turned a.weight").shape == (128, 4)
    assert np.abs(make("plain a.weight") - weight).max() < 0.02
    codes, scales = make("eight_codes a.weight"), make("eight_scales a.weight")
    assert np.abs((codes.astype(np.float32) - 128) * scales[:, None] - weight).max() < 0.03
    codes, scales = make("four_codes a.weight"), make("four_scales a.weight")
    halves = np.stack([codes & 15, codes >> 4], axis=-1).reshape(16, 32).astype(np.float32)
    off = (halves - 8) * scales[:, None] - weight.reshape(16, 32)
    assert np.sqrt(np.square(off).mean() / np.square(weight).mean()) < 0.1
    assert np.linalg.norm(make("convolved b").reshape(2, -1), axis=1) == pytest.approx([2, 3])

    with zipfile.ZipFile(voxcpm_files.GRAPHS) as graphs:
        lists = json.loads(graphs.read("tensors.json"))
        assert set(graphs.namelist()) == {"tensors.json", *(f"{name}.onnx" for name in lists)}
    ways = {asked.split(" ")[0] for tensors in lists.values() for _, asked in tensors}
    assert all(hasattr(make, f"_{way}") for way in ways)


def a_device(maker="WebGPU", **facts):
    return SimpleNamespace(ep_name=maker, device=SimpleNamespace(metadata=facts))


@pytest.mark.parametrize(
    ("devices", "place"),
    [
        ([], None),
        ([a_device(Discrete="0", DxgiVideoMemory="8000 MB", DxgiHighPerformanceIndex="0")], None),
        ([a_device(Discrete="1", DxgiVideoMemory="2010 MB", DxgiHighPerformanceIndex="0")], None),
        (
            [
                a_device("CPU"),
                a_device(Discrete="0", DxgiVideoMemory="483 MB", DxgiHighPerformanceIndex="1"),
                a_device(Discrete="1", DxgiVideoMemory="3962 MB", DxgiHighPerformanceIndex="0"),
            ],
            "0",
        ),
    ],
)
def test_which_graphics_card_is_used(monkeypatch, devices, place):
    add_on = SimpleNamespace(get_ep_name=lambda: "WebGPU", get_library_path=lambda: "")
    monkeypatch.setitem(sys.modules, "onnxruntime_ep_webgpu", add_on)
    monkeypatch.setattr(voxcpm.sys, "platform", "win32")
    monkeypatch.setattr(voxcpm.ort, "get_ep_devices", lambda: devices)
    monkeypatch.setattr(voxcpm.ort, "register_execution_provider_library", lambda *_: None)
    card = voxcpm.find_card()
    assert (card and card.place) == place
    monkeypatch.setenv("DUB_CARD", "0")
    assert voxcpm.find_card() is None


def test_a_card_that_fails_is_done_without(monkeypatch, capsys):
    class Model:
        def __init__(self, *_paths_and_threads, card=None):
            self.card = card

        def leave_card(self):
            self.card = None

        def say(self, text, *_):
            if self.card:
                raise RuntimeError("the card is lost")
            return np.full(4, len(text), np.float32)

    monkeypatch.setattr(voxcpm, "VoxCPM", lambda *given: Model(*given[:3], card=given[3] if given[3:] else None))
    monkeypatch.setattr(voxcpm, "find_card", lambda: "a card")
    voices = voice.Voices()
    for _ in range(2):
        assert voices.say("clone", voice.Ask("Tell me", "en", "calm", 1))[0][0] == len("Tell me")
    assert capsys.readouterr().err.count("the card is lost") == 1

    def unknown():
        raise ImportError("blocked")

    monkeypatch.setattr(voxcpm, "find_card", unknown)
    longer = voice.Voices().say("clone", voice.Ask("Tell me what you think of it", "en", "calm", 1))
    assert longer[0][0] == len("(calm, friendly, explaining)Tell me what you think of it")
    assert "blocked" in capsys.readouterr().err


def test_chinese_for_the_voice_is_simplified():
    assert voice.simplified("海倫的血量剩下 49%，還有護甲") == "海伦的血量剩下 49%，还有护甲"


@pytest.fixture
def claude_says(server, monkeypatch):
    """Claude's side of the talk: `say` turns each question into the answer, which ends with `stop` and is billed as
    `usage`. Returns what was asked."""
    monkeypatch.setenv("ANTHROPIC_BASE_URL", server.address)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "for-the-test")
    asked = []

    def listen_with(say, stop="end_turn", usage=None):
        def answer(request):
            body = json.loads(request.rfile.read(int(request.headers["Content-Length"])))
            asked.append(body)
            text = json.dumps(say(body["messages"][0]["content"]))
            if stop == "max_tokens":
                text = text[:-3]
            message = {
                "id": "msg_1",
                "type": "message",
                "role": "assistant",
                "model": body["model"],
                "content": [],
                "stop_reason": None,
                "stop_sequence": None,
                "usage": {"input_tokens": 1, "output_tokens": 1},
            }
            half = len(text) // 2
            events = [
                {"type": "message_start", "message": message},
                {"type": "content_block_start", "index": 0, "content_block": {"type": "text", "text": ""}},
                *(
                    {"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": part}}
                    for part in (text[:half], text[half:])
                ),
                {"type": "content_block_stop", "index": 0},
                {
                    "type": "message_delta",
                    "delta": {"stop_reason": stop, "stop_sequence": None},
                    "usage": usage or {"output_tokens": 1},
                },
                {"type": "message_stop"},
            ]
            request.send_response(200)
            request.send_header("Content-Type", "text/event-stream")
            request.end_headers()
            for event in events:
                request.wfile.write(f"event: {event['type']}\ndata: {json.dumps(event)}\n\n".encode())

        server.answer = answer
        return asked

    return listen_with


def test_env_file_fills_in_only_what_is_missing(tmp_path, monkeypatch):
    monkeypatch.setenv("DUB_HOME", str(tmp_path))
    monkeypatch.setenv("DUB_THREADS", "3")
    monkeypatch.setenv("DUB_TRANSLATE_MODEL", "placeholder")
    monkeypatch.delenv("DUB_TRANSLATE_MODEL")
    (tmp_path / ".env").write_text('# DUB_PASSWORD=no\nDUB_THREADS=9\nDUB_TRANSLATE_MODEL="some-model"\n')
    config.read_env_files()
    assert config.threads() == 3
    assert config.translate_model() == "some-model"
    assert "# DUB_PASSWORD" not in os.environ


def test_a_profile_nobody_signed_in_to_is_not_a_sign_in(tmp_path, monkeypatch):
    """What a removed sign-in leaves behind: the client is made without a word and only fails when it asks."""
    for name in ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_PROFILE"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("DUB_HOME", str(tmp_path))
    monkeypatch.setenv("ANTHROPIC_CONFIG_DIR", str(tmp_path))
    (tmp_path / "configs").mkdir()
    (tmp_path / "configs" / "default.json").write_text('{"authentication": {"type": "user_oauth"}}')
    assert not claude.ready()
    with pytest.raises(DubError) as failed:
        claude.ask("rules", "question", translate.Script)
    assert failed.value.code == "NO_KEY"

    (tmp_path / ".env").write_text("ANTHROPIC_API_KEY=for-the-test\n")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "placeholder")
    monkeypatch.delenv("ANTHROPIC_API_KEY")
    assert claude.ready()


def test_translation_asks_and_reads(claude_says):
    lines = [{"id": f"{i:08x}", "start": i, "end": i + 0.9, "text": f"câu {i}"} for i in range(40)]
    lines[5] |= {"text": "Vân ca lên giày kiên cường", "unsure": ["Vân ca"]}
    words = {"text": "text", "short": "short", "mood": "odd"}
    asked = claude_says(
        lambda question: {
            "lines": [{"id": line["id"], "said": line["said"], **words} for line in json.loads(question)["lines"]]
        }
    )
    got = []
    wanted, before = {line["id"] for line in lines[2:]}, {lines[0]["id"]: "sentence 0"}
    translate.translate(lines, "vi", "th", wanted, lambda some, done, total: got.extend(some), before)
    assert len(asked) == 2
    assert asked[0]["model"] == "claude-opus-5-6"
    assert "Thai" in asked[0]["system"][0]["text"]
    first, second = (json.loads(one["messages"][0]["content"]) for one in asked)
    assert (first["said_before"], first["translated_before"]) == ("câu 0 câu 1", "sentence 0")
    assert [line.get("unsure") for line in first["lines"][2:5]] == [None, ["Vân ca"], None]
    assert first["names"] == {"Vân ca": "Zanis", "Giày kiên cường": "Gilded Greaves"}
    assert second["translated_before"] == " ".join(["text"] * 6)
    assert [line["id"] for line in got] == [line["id"] for line in lines[2:]]
    assert {line["mood"] for line in got} == {"clear"}


LINE = {"id": "00000001", "start": 0, "end": 1, "text": "câu"}


def test_what_a_question_costs(claude_says):
    spent = []

    def says(_):
        return {"lines": [{"id": LINE["id"], "said": "câu", "text": "line", "short": "line", "mood": "calm"}]}

    def translate_it():
        translate.translate([LINE], "vi", "en", {LINE["id"]}, lambda *_: None, spent=spent.extend)

    tokens = {"input_tokens": 1000, "cache_creation_input_tokens": 2000, "cache_read_input_tokens": 4000}
    claude_says(says, usage={**tokens, "output_tokens": 500})
    translate_it()
    assert spent == [{"model": "claude-opus-5-6", "asked": 7000, "answered": 500, "usd": pytest.approx(0.0248)}]

    # An answer that was cut off is of no use and paid for all the same.
    spent.clear()
    claude_says(says, "max_tokens", {**tokens, "output_tokens": 48_000})
    with pytest.raises(DubError, match="max_tokens"):
        translate_it()
    assert spent[0]["answered"] == 48_000

    # One model declined in the middle and another went on: each at its own price.
    spent.clear()
    asked = {"input_tokens": 1_000_000, "cache_creation_input_tokens": 0, "cache_read_input_tokens": 0}
    attempts = [
        {"type": "message", "model": "claude-opus-5-6", **asked, "output_tokens": 0},
        {"type": "fallback_message", "model": "claude-opus-4-8", **asked, "output_tokens": 0},
    ]
    claude_says(says, usage={"output_tokens": 0, "iterations": attempts})
    translate_it()
    assert [(use["model"], use["usd"]) for use in spent] == [("claude-opus-5-6", 4), ("claude-opus-4-8", 5)]


def test_adding_up_what_was_spent():
    project = {"spent": []}
    use = {"model": "claude-opus-5-6", "asked": 10, "answered": 5, "usd": 0.5}
    costs.spend(project, "translate", "en", uses=[use, use])
    costs.spend(project, "translate", "en", seconds=2.04)
    costs.spend(project, "speak", "en", "clone", 60)
    costs.spend(project, "speak", "en", "light", 5)
    assert [(row["stage"], row["voice"], row["seconds"]) for row in project["spent"]] == [
        ("translate", "", 2.0),
        ("speak", "clone", 60),
        ("speak", "light", 5),
    ]
    assert costs.total(project) == {"seconds": 67, "tokens": 30, "usd": 1.0}
    assert use["asked"] == 10
    # Without a known price for all of it, no sum is made up.
    costs.spend(project, "translate", "en", uses=[{**use, "model": "another", "usd": None}])
    assert costs.total(project)["usd"] is None
    dated = costs.used("claude-haiku-4-5-20251001", SimpleNamespace(input_tokens=1_000_000, output_tokens=0))
    assert dated["usd"] == 1


def test_sentences_out_of_words(claude_says):
    said = ["anh", "em", "ơi", "đầu", "tiên", "là", "giáp", "tiếp", "theo"]
    words = [(word, i * 0.4 + (1 if i > 2 else 0), i * 0.4 + 0.3 + (1 if i > 2 else 0)) for i, word in enumerate(said)]
    # The answer leaves a gap, overlaps itself and forgets the last words; the lines still hold every word once.
    asked = claude_says(
        lambda _: {
            "lines": [
                {"first": 0, "last": 2, "said": "Anh em ơi!", "unsure": []},
                {"first": 4, "last": 6, "said": "Đầu tiên là giáp.", "unsure": ["giáp", "not there"]},
            ]
        }
    )
    reached = []
    lines = translate.sentences(
        words, "vi", lambda *at: reached.append(at), [(0.0, "anh em"), (2.2, "đầu tiên là ráp")]
    )
    question = asked[0]["messages"][0]["content"]
    assert question.startswith("(or: anh em) 0:anh 1:em")
    assert "2:ơi (1.1s) \n(or: đầu tiên là ráp) 3:đầu" in question
    assert asked[0]["output_config"]["effort"] == "high"
    assert reached[-2:] == [(6, 9), (9, 9)]
    assert "Nakroth" in asked[0]["system"][0]["text"]
    assert [line.get("unsure") for line in lines] == [[], ["giáp"], None]
    assert [line["text"] for line in lines] == ["Anh em ơi!", "Đầu tiên là giáp.", "tiếp theo"]
    assert [(line["start"], line["end"]) for line in lines] == [
        (words[0][1], words[2][2]),
        (words[3][1], words[6][2]),
        (words[7][1], words[8][2]),
    ]


def test_a_long_video_is_written_down_in_parts(claude_says, monkeypatch):
    monkeypatch.setattr(translate, "WORDS", 4)
    words = [(word, float(i), i + 0.5) for i, word in enumerate(["một", "hai", "ba", "bốn", "năm", "sáu"])]
    asked = claude_says(
        lambda question: {"lines": [{"first": 0, "last": 9, "said": f"Phần {len(asked)}.", "unsure": []}]}
    )
    lines = translate.sentences(words, "vi", lambda *_: None, [(4.0, "lăm")])
    assert [line["text"] for line in lines] == ["Phần 1.", "Phần 2."]
    assert (lines[0]["start"], lines[-1]["end"]) == (0, 5.5)
    second = asked[1]["messages"][0]["content"]
    assert second.startswith("Written down so far:\nPhần 1.\n\nGo on with:\n")
    assert "(or: lăm)" in second


def test_names_a_person_added_come_first(tmp_path, monkeypatch):
    monkeypatch.setenv("DUB_HOME", str(tmp_path))
    names.keep_own("FPT: em p, ép pê\n\nTiên Di\n")
    assert names.sheet("vi").splitlines()[0] == "Names of this channel: FPT (heard as em p, ép pê); Tiên Di"
    assert names.listened_for()[:3] == ["FPT", "F P T", "TIÊN DI"]
    assert names.abroad("Tiên Di cầm Lữ Bố của FPT", "vi", "zh") == {
        "FPT": "FPT",
        "Tiên Di": "Tiên Di",
        "Lữ Bố": "呂布",
    }
    names.keep_own("")
    assert names.sheet("vi").startswith("Heroes: ")


def test_names_of_a_foreign_video():
    assert names.abroad("Kahlii used Dash with SGP", "en", "vi") == {"SGP": "SGP", "Kahlii": "Kahlii"}
    assert names.abroad("敵方呂布來了", "zh", "vi") == {"呂布": "Lữ Bố"}
    assert "呂布" in names.sheet("zh")
    assert "Lữ Bố" not in names.sheet("zh")


def test_a_foreign_video_is_asked_about_in_its_language(claude_says):
    asked = claude_says(lambda _: {"lines": [{"first": 0, "last": 0, "said": "呂布！", "unsure": []}]})
    words = [("你不", 0.0, 0.5), ("來了", 0.5, 1.0), ("嗎", 1.0, 1.2)]
    lines = translate.sentences(words, "zh", lambda *_: None)
    assert [line["text"] for line in lines] == ["呂布！", "來了嗎"]
    rules = asked[0]["system"][0]["text"]
    assert "Traditional Chinese" in rules
    assert "without spaces" in rules
    assert "mắt rọt" not in rules

    asked = claude_says(lambda _: {"lines": []})
    translate.translate([{"id": "00000001", "start": 0, "end": 1, "text": "Hi"}], "en", "vi", {"00000001"}, print)
    assert "anh em" in asked[-1]["system"][0]["text"]


def test_every_name_of_the_game_is_whole():
    known = names.of_the_game()
    assert {name.kind for name in known} == set(names.KINDS) - {"own"}
    assert len({(name.kind, name.vi) for name in known}) == len(known)
    assert all(
        called.strip() == called and called
        for name in known
        for spoken in config.LANGUAGES
        for called in name.called(spoken)
    )
    assert not {"SGP", "NAKROTH", "GIÀY KIÊN CƯỜNG"} - set(names.listened_for())


def test_word_pieces_out_of_a_model_file():
    def piece(text: str, score: float) -> bytes:
        inside = b"\x0a" + bytes([len(text.encode())]) + text.encode() + b"\x15" + struct.pack("<f", score)
        return b"\x0a" + bytes([len(inside)]) + inside

    long = "▁" + "A" * 130  # its size takes two bytes
    inside = b"\x0a\x85\x01" + long.encode() + b"\x15" + struct.pack("<f", -2.0) + b"\x18\x01"
    model = piece("<blk>", 0) + piece("▁HAI", -4.5) + b"\x0a\x8f\x01" + inside + b"\x12\x03abc"
    assert listen.word_pieces(model) == [("<blk>", 0), ("▁HAI", -4.5), (long, -2.0)]


@pytest.mark.parametrize(("status", "code"), [(401, "NO_KEY"), (400, "TRANSLATE_FAILED")])
def test_translation_that_is_refused(server, monkeypatch, status, code):
    monkeypatch.setenv("ANTHROPIC_BASE_URL", server.address)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "for-the-test")

    def answer(request):
        request.rfile.read(int(request.headers["Content-Length"]))
        request.send_response(status)
        request.send_header("Content-Type", "application/json")
        request.end_headers()
        request.wfile.write(io.BytesIO(b'{"type":"error","error":{"type":"some_error","message":"no"}}').read())

    server.answer = answer
    line = {"id": "00000001", "start": 0, "end": 1, "text": "câu"}
    with pytest.raises(DubError) as failed:
        translate.translate([line], "vi", "en", {line["id"]}, lambda *_: None)
    assert failed.value.code == code
