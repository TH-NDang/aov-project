"""The whole program from the outside, with real FFmpeg and made-up voices."""

import json
import subprocess
import threading
import time

from conftest import added, sent, settle

from dub import claude
from dub.config import DubError


def of(project: dict, lang: str, index: int) -> dict:
    return project["dubs"][lang][project["lines"][index]["id"]]


def test_a_video_goes_all_the_way_by_itself(client, dubbed):
    assert dubbed["name"] == "Trận đấu"
    assert dubbed["duration"] > 5.9
    assert [line["text"] for line in dubbed["lines"]] == ["Câu thứ nhất.", "Câu thứ hai.", "Câu thứ ba."]
    for lang in ("en", "th"):
        for index in range(3):
            dub = of(dubbed, lang, index)
            taken = next(take for take in dub["takes"] if take["id"] == dub["take"])
            # Three seconds do not fit in two: the shorter text was said instead.
            assert taken["text"] == f"{lang} short"
            assert len(dub["takes"]) == 2
            assert dub["text"] == f"{lang} short"
            assert dub["other"].endswith("a long one")
    listed = client.get("/api/projects").json()
    assert listed[0]["said"] == {"en": 3, "th": 3}


def test_the_finished_files(client, dubbed, tmp_path):
    asked = client.post(f"/api/projects/{dubbed['id']}/jobs", json={"kind": "export", "lang": "th"})
    assert asked.status_code == 200
    project = settle(client, dubbed["id"])
    names = [file["name"] for file in project["exports"]["th"]["files"]]
    assert names == ["th.mp4", "th.m4a", "th.srt"]
    video = tmp_path / "out.mp4"
    answer = client.get(f"/api/projects/{dubbed['id']}/exports/th.mp4")
    assert "attachment" in answer.headers["content-disposition"]
    video.write_bytes(answer.content)
    shown = subprocess.run(
        ["ffprobe", "-v", "error", "-of", "json", "-show_streams", "-show_format", str(video)], capture_output=True
    )
    info = json.loads(shown.stdout)
    assert [stream["codec_name"] for stream in info["streams"]] == ["h264", "aac"]
    assert abs(float(info["format"]["duration"]) - 6) < 0.1
    words = client.get(f"/api/projects/{dubbed['id']}/exports/th.srt").text
    assert words.startswith("1\n00:00:00,500 --> 00:00:01,")
    assert "th short" in words
    assert project["exports"]["th"]["old"] is False
    line = project["lines"][0]["id"]
    edit = {"kind": "dub", "lang": "th", "line": line, "text": "th other"}
    edited = client.patch(f"/api/projects/{dubbed['id']}", json={"edits": [edit]}).json()
    assert edited["exports"]["th"]["old"] is True


def test_words_to_listen_to_again(client, dubbed):
    lines = [{**line, "unsure": ["nhất"]} if at == 0 else line for at, line in enumerate(dubbed["lines"])]
    edited = client.patch(f"/api/projects/{dubbed['id']}", json={"edits": [{"kind": "lines", "lines": lines}]}).json()
    assert [line["unsure"] for line in edited["lines"]] == [["nhất"], [], []]


def test_edits_and_one_more_take(client, dubbed):
    line = dubbed["lines"][0]["id"]
    before = of(dubbed, "en", 0)
    edited = client.patch(
        f"/api/projects/{dubbed['id']}",
        json={"edits": [{"kind": "dub", "lang": "en", "line": line, "text": "A short one", "mood": "calm"}]},
    ).json()
    assert of(edited, "en", 0)["text"] == "A short one"
    assert of(edited, "en", 0)["take"] == before["take"]
    client.post(
        f"/api/projects/{dubbed['id']}/jobs", json={"kind": "speak", "lang": "en", "lines": [line], "again": True}
    )
    after = of(settle(client, dubbed["id"]), "en", 0)
    assert len(after["takes"]) == len(before["takes"]) + 1
    assert after["takes"][-1]["text"] == "A short one"
    assert after["take"] == after["takes"][-1]["id"]
    assert after["takes"][-1]["mood"] == "calm"


def test_a_refused_edit_changes_nothing(client, dubbed):
    line = dubbed["lines"][0]["id"]
    edits = [
        {"kind": "project", "name": "Another name"},
        {"kind": "dub", "lang": "en", "line": line, "take": "0" * 12},
    ]
    assert client.patch(f"/api/projects/{dubbed['id']}", json={"edits": edits}).json()["code"] == "BAD_EDIT"
    assert client.get(f"/api/projects/{dubbed['id']}").json()["name"] == dubbed["name"]


def test_lines_never_overlap(client, dubbed):
    lines = dubbed["lines"]
    moved = [{**lines[0], "start": 1.0, "end": 3.5}, lines[1], {**lines[2], "end": 99}]
    edited = client.patch(f"/api/projects/{dubbed['id']}", json={"edits": [{"kind": "lines", "lines": moved}]}).json()
    times = [(line["start"], line["end"]) for line in edited["lines"]]
    assert times[1][0] == times[0][1] == 3.5
    assert times[2][1] <= edited["duration"]


def test_a_take_at_another_pace(client, dubbed):
    take = of(dubbed, "en", 0)["take"]
    address = f"/api/projects/{dubbed['id']}/takes/{take}"
    whole, quicker = client.get(address), client.get(address, params={"pace": 1.25})
    assert whole.status_code == quicker.status_code == 200
    assert 0.75 < len(quicker.content) / len(whole.content) < 0.85
    assert client.get(address, headers={"Range": "bytes=0-99"}).status_code == 206


def test_stopping_a_job_and_going_on(client, dubbed, monkeypatch):
    client.app.state.jobs._let_go()
    monkeypatch.setenv("FAKE_SLOW", "5")
    job = client.post(f"/api/projects/{dubbed['id']}/jobs", json={"kind": "speak", "lang": "en"}).json()
    while client.get(f"/api/projects/{dubbed['id']}/pulse").json()["jobs"][0]["stage"] != "speak":
        time.sleep(0.05)
    began = time.monotonic()
    client.delete(f"/api/jobs/{job['id']}")
    settle(client, dubbed["id"], 3)
    assert time.monotonic() - began < 2
    monkeypatch.setenv("FAKE_SLOW", "0")
    time.sleep(0.2)
    client.post(f"/api/projects/{dubbed['id']}/jobs", json={"kind": "export", "lang": "en"})
    assert "en" in settle(client, dubbed["id"])["exports"]


def test_trying_again_goes_on_from_the_step_that_failed(client, video, tmp_path, monkeypatch):
    monkeypatch.setenv("FAKE_DEAF", "1")
    made = added(client, video, targets=["en"])
    assert settle(client, made)["lines"] == []
    job = client.get(f"/api/projects/{made}/pulse").json()["jobs"][0]
    assert (job["code"], job["stage"], job["detail"]) == ("FAILED", "listen", "RuntimeError: cannot hear")
    assert "in words" in (tmp_path / "home" / "errors.log").read_text(encoding="utf-8")

    client.app.state.jobs._let_go()
    monkeypatch.delenv("FAKE_DEAF")
    client.post(f"/api/projects/{made}/jobs", json={"kind": "prepare"})
    assert len(settle(client, made)["lines"]) == 3
    assert (tmp_path / "home" / "projects" / made / "splits").read_text() == "x"


def test_a_library_windows_does_not_let_run(client, video, monkeypatch):
    monkeypatch.setenv("FAKE_BLOCKED", "1")
    made = added(client, video, targets=["en"])
    settle(client, made)
    assert client.get(f"/api/projects/{made}/pulse").json()["jobs"][0]["code"] == "BLOCKED"


def test_writing_down_anew(client, dubbed, tmp_path):
    before = {line["id"] for line in dubbed["lines"]}
    heard = tmp_path / "home" / "projects" / dubbed["id"] / "heard.json"
    heard.write_text('{"lines": [[["cũ", 0.5, 1.0]]], "otherwise": []}', encoding="utf-8")
    client.post(f"/api/projects/{dubbed['id']}/jobs", json={"kind": "prepare", "again": True})
    anew = settle(client, dubbed["id"])
    assert [line["text"] for line in anew["lines"]] == [line["text"] for line in dubbed["lines"]]
    after = {line["id"] for line in anew["lines"]}
    assert not before & after
    assert set(anew["dubs"]["en"]) == set(anew["dubs"]["th"]) == after


def test_names_are_kept(client, tmp_path):
    assert client.get("/api/names").json() == {"text": ""}
    assert client.put("/api/names", json={"text": "FPT: em p\n"}).json() == {"text": "FPT: em p"}
    assert (tmp_path / "home" / "names.txt").read_text(encoding="utf-8") == "FPT: em p"


def test_a_key_is_checked_and_kept_but_never_shown(client, tmp_path, monkeypatch):
    def check(key):
        if key != "sk-ant-right":
            raise DubError("WRONG_KEY")

    monkeypatch.setattr(claude, "check_key", check)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "")
    env = tmp_path / "home" / ".env"
    env.write_text("DUB_THREADS=3\nANTHROPIC_API_KEY=old\n")
    assert client.put("/api/key", json={"key": "sk-ant-wrong"}).json()["code"] == "WRONG_KEY"
    assert "old" in env.read_text()
    assert client.put("/api/key", json={"key": "sk-ant-right"}).json() == {"ok": True}
    assert env.read_text() == "DUB_THREADS=3\nANTHROPIC_API_KEY=sk-ant-right\n"
    assert "sk-ant" not in client.get("/api/state").text


def test_a_file_that_is_no_video(client, tmp_path):
    for name in ("words.txt", "broken.mp4"):
        refused = client.post("/api/videos", params={"name": name}, content=b"hello")
        assert (refused.status_code, refused.json()["code"]) == (400, "NOT_A_VIDEO")
    assert not list((tmp_path / "home" / "projects").rglob("source.*"))


def test_what_is_spoken_is_told_before_anything_is_chosen(client, video, tmp_path, monkeypatch):
    waiting = sent(client, video)
    assert client.get("/api/projects").json() == []
    assert client.post(f"/api/videos/{waiting}/spoken").json() == {"spoken": "th", "sure": True}
    asked = {"video": waiting, "name": "Trận", "spoken": "th", "targets": ["vi"], "engine": "light"}
    made = client.post("/api/projects", json=asked).json()
    assert (made["id"], made["name"], made["source"]) == (waiting, "Trận", "source.mp4")
    assert len(settle(client, waiting)["lines"]) == 3
    # It is a project now, and no longer waits.
    assert client.post("/api/projects", json=asked).json()["code"] == "NOT_FOUND"

    unwanted = sent(client, video)
    client.delete(f"/api/videos/{unwanted}")
    assert client.post(f"/api/videos/{unwanted}/spoken").status_code == 404
    assert not (tmp_path / "home" / "projects" / ".received" / unwanted).exists()


def test_a_video_does_not_wait_until_its_language_is_told(client, video, monkeypatch):
    monkeypatch.setenv("FAKE_SLOW", "20")
    waiting, answers = sent(client, video), []
    listening = threading.Thread(target=lambda: answers.append(client.post(f"/api/videos/{waiting}/spoken")))
    listening.start()
    while not client.app.state.quick._running:
        time.sleep(0.02)
    asked = {"video": waiting, "name": "Trận", "spoken": "vi", "targets": ["en"], "engine": "light"}
    assert client.post("/api/projects", json=asked).status_code == 200
    listening.join(5)
    assert [answer.status_code for answer in answers] == [400]


def test_a_voice_that_follows_someone_needs_their_word(client, video):
    asked = {"video": sent(client, video), "name": "Trận", "spoken": "vi", "targets": ["en"], "engine": "clone"}
    assert client.post("/api/projects", json=asked).json()["code"] == "NO_CONSENT"


def test_the_voice_of_a_video_can_change(client, video):
    made = added(client, video, targets=["en"])
    address, line = f"/api/projects/{made}", settle(client, made)["lines"][0]["id"]
    clone = {"kind": "voice", "lang": "en", "engine": "clone", "speaker": "hai-dang"}
    for engine in ("near", "clone"):
        assert client.patch(address, json={"edits": [{**clone, "engine": engine}]}).json()["code"] == "NO_CONSENT"
    agreed = client.patch(address, json={"edits": [{"kind": "project", "consent": True}, clone]}).json()
    assert agreed["voices"]["en"]["engine"] == "clone"
    client.post(f"{address}/jobs", json={"kind": "speak", "lang": "en", "lines": [line]})
    takes = of(settle(client, made), "en", 0)["takes"]
    assert (takes[0]["engine"], takes[-1]["engine"]) == ("light", "clone")


def test_another_voice_is_made_beside_the_one_in_use(client, video):
    made = added(client, video, spoken="th", targets=["vi"], speaker="truc-ly")
    address, before = f"/api/projects/{made}", settle(client, made)
    client.post(f"{address}/jobs", json={"kind": "export", "lang": "vi", "files": ["subtitles"]})
    settle(client, made)
    other = {"engine": "light", "speaker": "minh-triet"}
    asked = {"kind": "speak", "lang": "vi", "voice": {**other, "engine": "clone"}}
    assert client.post(f"{address}/jobs", json=asked).json()["code"] == "NO_CONSENT"
    assert client.post(f"{address}/jobs", json={**asked, "voice": {**other, "engine": "near"}}).status_code == 400
    client.post(f"{address}/jobs", json={**asked, "voice": other})
    both = settle(client, made)

    def said(project: dict) -> list[str]:
        """In whose voice each line is heard."""
        dubs = [of(project, "vi", index) for index in range(3)]
        return [next(take["speaker"] for take in dub["takes"] if take["id"] == dub["take"]) for dub in dubs]

    assert [of(both, "vi", index)["take"] for index in range(3)] == [
        of(before, "vi", index)["take"] for index in range(3)
    ]
    made_from = both["exports"]["vi"]
    assert (made_from["old"], made_from["voice"]) == (False, "light:truc-ly")
    change = {"kind": "voice", "lang": "vi"}
    changed = client.patch(address, json={"edits": [change | other]}).json()
    assert said(changed) == ["minh-triet"] * 3
    # One line stays in the voice it was in, because the person picked it so, also after going there and back.
    line, take = changed["lines"][1]["id"], of(before, "vi", 1)["take"]
    back = change | {"engine": "light", "speaker": "truc-ly"}
    edits = [{"kind": "dub", "lang": "vi", "line": line, "take": take}, back, change | other]
    mixed = client.patch(address, json={"edits": edits}).json()
    assert said(mixed) == ["minh-triet", "truc-ly", "minh-triet"]
    assert said(client.patch(address, json={"edits": [back]}).json()) == ["truc-ly"] * 3


def test_what_a_video_took(client, dubbed):
    rows = {(row["stage"], row["lang"], row["voice"]): row for row in dubbed["spent"]}
    assert list(rows)[:2] == [("open", "", ""), ("separate", "", "")]
    assert {("speak", "en", "clone"), ("speak", "th", "clone"), ("translate", "th", "")} < set(rows)
    assert rows["translate", "en", ""]["claude"] == [
        {"model": "claude-opus-5-6", "asked": 900, "answered": 100, "usd": 0.0056}
    ]
    assert dubbed["unrecorded"] is False
    listed = client.get("/api/projects").json()[0]["spent"]
    assert (listed["tokens"], round(listed["usd"], 4)) == (2000, 0.0112)
    assert client.get("/api/state").json()["money"]["dong"] > 20_000


def test_a_foreign_video_into_vietnamese(client, video):
    waiting = sent(client, video)
    asked = {"video": waiting, "name": "Trận", "spoken": "th", "engine": "light", "targets": ["vi", "th"]}
    assert client.post("/api/projects", json=asked).json()["code"] == "BAD_EDIT"
    made = added(client, video, spoken="th", targets=["vi"], speaker="truc-ly")
    project = settle(client, made)
    assert [line["text"] for line in project["lines"]] == ["Th 0.", "Th 1.", "Th 2."]
    dub = of(project, "vi", 0)
    assert (dub["text"], dub["takes"][0]["speaker"]) == ("vi short", "truc-ly")

    address = f"/api/projects/{made}"
    # The language it was said to be in turns out to be another one, and into that one it is not dubbed.
    change = {"kind": "project", "spoken": "vi"}
    assert client.patch(address, json={"edits": [change]}).json()["code"] == "BAD_EDIT"
    changed = client.patch(address, json={"edits": [{**change, "targets": ["en"]}]}).json()
    assert (changed["spoken"], changed["targets"]) == ("vi", ["en"])


def test_a_project_from_an_earlier_version(client, dubbed, tmp_path):
    client.app.state.store._open.clear()
    file = tmp_path / "home" / "projects" / dubbed["id"] / "project.json"
    kept = json.loads(file.read_text(encoding="utf-8"))
    later = ("spoken", "speaker", "voices", "spent", "unrecorded")
    file.write_text(json.dumps({key: kept[key] for key in kept if key not in later}))
    again = client.get(f"/api/projects/{dubbed['id']}").json()
    assert (again["spoken"], again["speaker"]) == ("vi", "hai-dang")
    assert (again["voices"], again["spent"], again["unrecorded"]) == ({}, [], True)


def test_what_each_voice_is_for(client):
    voices = {voice["id"]: voice for voice in client.get("/api/state").json()["voices"]}
    assert voices["vieneu"]["engines"] == ["clone", "light"]
    assert voices["vieneu"]["languages"] == ["vi"]
    # Every language has a voice of its own but Thai and Chinese, and every one can follow the narrator.
    for engine, spoken in (("clone", {"vi", "en", "th", "id", "zh"}), ("light", {"vi", "en", "id"})):
        assert {lang for one in voices.values() if engine in one["engines"] for lang in one["languages"]} == spoken


def test_removing_and_bringing_back(client, dubbed):
    client.delete(f"/api/projects/{dubbed['id']}")
    assert client.get(f"/api/projects/{dubbed['id']}").status_code == 404
    assert client.get("/api/projects").json() == []
    client.post(f"/api/projects/{dubbed['id']}/restore")
    assert client.get(f"/api/projects/{dubbed['id']}").json()["lines"] == dubbed["lines"]


def test_who_may_use_it(client, dubbed, monkeypatch):
    assert client.get("/api/projects", headers={"Host": "evil.example"}).status_code == 403
    assert client.post("/api/setup", json={"voice": "supertonic"}, headers={"X-Dub": ""}).status_code == 200
    del client.headers["X-Dub"]
    assert client.delete(f"/api/projects/{dubbed['id']}").json()["code"] == "WRONG_CALLER"
    client.headers["X-Dub"] = "test"
    monkeypatch.setenv("DUB_PASSWORD", "mật khẩu")
    assert client.get("/api/projects").json()["code"] == "SIGN_IN"
    assert client.get(f"/api/projects/{dubbed['id']}/media/play").status_code == 401
    assert client.post("/api/sign-in", json={"password": "wrong"}).status_code == 401
    assert client.post("/api/sign-in", json={"password": "mật khẩu"}).status_code == 200
    assert client.get("/api/projects").status_code == 200


def test_files_outside_stay_outside(client, dubbed):
    for address in ("takes/..%2f..%2fproject", "exports/..%2fproject.json", "exports/project.json"):
        assert client.get(f"/api/projects/{dubbed['id']}/{address}").status_code == 404
    assert client.get("/api/projects/..%2f..%2fmodels").status_code == 404


def test_the_sample_is_ready_to_use(client):
    project = client.post("/api/sample").json()
    assert len(project["lines"]) == 7
    assert project["targets"] == ["en", "th", "id", "zh"]
    take = of(project, "th", 0)["take"]
    assert client.get(f"/api/projects/{project['id']}/takes/{take}", params={"pace": 1.1}).status_code == 200
    client.post(f"/api/projects/{project['id']}/jobs", json={"kind": "export", "lang": "th", "files": ["sound"]})
    assert settle(client, project["id"])["exports"]["th"]["files"][0]["size"] > 500_000
