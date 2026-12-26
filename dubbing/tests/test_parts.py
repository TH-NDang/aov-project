import io
import json
import os
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from types import SimpleNamespace

import numpy as np
import pytest
import soundfile as sf

from dub import claude, config, fit, listen, models, translate
from dub.config import DubError
from dub.models import Model
from dub.work import srt


def test_how_a_line_fits():
    lines = [{"start": 1.0, "end": 2.0}, {"start": 3.0, "end": 4.0}]
    assert fit.slot(lines, 0, 10) == pytest.approx(1.88)
    assert fit.slot(lines, 1, 10) == 7
    assert fit.rate(1.5, 2) == 1
    assert fit.rate(2.2, 2) == 1.1
    assert fit.rate(9, 2) == fit.LIMIT


def test_lines_from_speech():
    assert listen.joined([(0, 1), (1.2, 2), (3, 5)]) == [(0, 2), (3, 5)]
    # The short one in the middle goes to the nearer side; a short one far from both stays alone.
    assert listen.joined([(0, 3), (3.7, 4.6), (5.0, 8), (10, 11)]) == [(0, 3), (3.7, 8), (10, 11)]
    assert listen.joined([(0, 10.5), (11, 12)]) == [(0, 10.5), (11, 12)]
    starts = [i * 0.5 + (2 if i > 11 else 0) for i in range(24)]
    parts = listen.cut_long([(f"w{i}", start, start + 0.4) for i, start in enumerate(starts)])
    assert [listen.as_line(part)["text"].split()[-1] for part in parts] == ["w11", "w23"]
    assert listen.as_line(parts[1])["start"] == starts[12]


def test_a_split_goes_on_where_it_was_broken_off(tmp_path, monkeypatch):
    rate = listen.RATE
    sound = np.random.default_rng(1).uniform(-0.5, 0.5, (30 * rate, 2))
    sf.write(tmp_path / "whole.wav", sound, rate, subtype="FLOAT")
    pieces = []

    class Engine:
        broken = True

        def process(self, sample_rate, samples):
            assert sample_rate == rate
            pieces.append(samples.shape[1] // rate)
            if self.broken and len(pieces) == 3:
                raise RuntimeError("out of power")
            return SimpleNamespace(stems=[SimpleNamespace(data=samples), SimpleNamespace(data=samples / 2)])

    monkeypatch.setattr(listen.sherpa_onnx, "OfflineSourceSeparation", lambda _: Engine())
    voice, bed = tmp_path / "voice.wav", tmp_path / "bed.wav"
    with pytest.raises(RuntimeError):
        listen.separate(tmp_path / "whole.wav", voice, bed, lambda *_: None)
    assert not voice.exists()

    Engine.broken = False
    listen.separate(tmp_path / "whole.wav", voice, bed, lambda *_: None)
    assert pieces == [10, 11, 11, 11, 4]
    assert sf.info(voice).duration == sf.info(bed).duration == 30
    assert np.allclose(sf.read(voice)[0], sound.mean(axis=1), atol=1e-4)
    assert np.allclose(sf.read(bed)[0], sound / 2, atol=1e-4)
    assert not list(tmp_path.glob("*.pcm"))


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

    monkeypatch.setitem(models.MODELS, "wrong", Model(f"{server.address}/other.bin", len(content), "0" * 64))
    with pytest.raises(DubError) as failed:
        models.fetch(["wrong"], lambda done, total: None)
    assert failed.value.code == "DOWNLOAD_FAILED"
    assert not (tmp_path / "other.bin.part").exists()


@pytest.fixture
def claude_says(server, monkeypatch):
    """Claude's side of the talk: `say` turns each question into the answer. Returns what was asked."""
    monkeypatch.setenv("ANTHROPIC_BASE_URL", server.address)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "for-the-test")
    asked = []

    def listen_with(say):
        def answer(request):
            body = json.loads(request.rfile.read(int(request.headers["Content-Length"])))
            asked.append(body)
            reply = {
                "id": "msg_1",
                "type": "message",
                "role": "assistant",
                "model": body["model"],
                "content": [{"type": "text", "text": json.dumps(say(body["messages"][0]["content"]))}],
                "stop_reason": "end_turn",
                "stop_sequence": None,
                "usage": {"input_tokens": 1, "output_tokens": 1},
            }
            request.send_response(200)
            request.send_header("Content-Type", "application/json")
            request.end_headers()
            request.wfile.write(json.dumps(reply).encode())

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
    words = {"text": "text", "short": "short", "mood": "odd"}
    asked = claude_says(
        lambda question: {
            "lines": [
                {"id": line["id"], "vietnamese": line["vietnamese"], **words} for line in json.loads(question)["lines"]
            ]
        }
    )
    got = []
    translate.translate(lines, "th", {line["id"] for line in lines[2:]}, lambda some, done, total: got.extend(some))
    assert len(asked) == 2
    assert asked[0]["model"] == "claude-opus-5-6"
    assert "Thai" in asked[0]["system"]
    assert json.loads(asked[0]["messages"][0]["content"])["said_before"] == "câu 0 câu 1"
    assert [line["id"] for line in got] == [line["id"] for line in lines[2:]]
    assert {line["mood"] for line in got} == {"clear"}


def test_sentences_out_of_words(claude_says):
    said = ["anh", "em", "ơi", "đầu", "tiên", "là", "giáp", "tiếp", "theo"]
    words = [(word, i * 0.4 + (1 if i > 2 else 0), i * 0.4 + 0.3 + (1 if i > 2 else 0)) for i, word in enumerate(said)]
    # The answer leaves a gap, overlaps itself and forgets the last words; the lines still hold every word once.
    asked = claude_says(
        lambda _: {
            "lines": [
                {"first": 0, "last": 2, "vietnamese": "Anh em ơi!"},
                {"first": 4, "last": 6, "vietnamese": "Đầu tiên là giáp."},
            ]
        }
    )
    lines = translate.sentences(words, lambda *_: None)
    assert "2:ơi (1.1s) 3:đầu" in asked[0]["messages"][0]["content"]
    assert [line["text"] for line in lines] == ["Anh em ơi!", "Đầu tiên là giáp.", "tiếp theo"]
    assert [(line["start"], line["end"]) for line in lines] == [
        (words[0][1], words[2][2]),
        (words[3][1], words[6][2]),
        (words[7][1], words[8][2]),
    ]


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
        translate.translate([line], "en", {line["id"]}, lambda *_: None)
    assert failed.value.code == code
