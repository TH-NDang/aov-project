"""Projects on disk: one folder each, with a JSON file saying everything about it."""

import json
import os
import re
import shutil
import threading
import time
import uuid
from collections.abc import Callable
from pathlib import Path

from .config import DubError, projects_dir
from .costs import spend, total
from .voice import FOLLOWS, SPEAKERS, key_of_take, voice_for, voice_key

ID = re.compile(r"[0-9a-f]{12}")
A_DAY = 86_400


class Store:
    """The only writer of the project files. Every change goes through `change`, under one lock."""

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._open: dict[str, dict] = {}
        projects_dir().mkdir(parents=True, exist_ok=True)

    def folder(self, project: str) -> Path:
        if not ID.fullmatch(project):
            raise DubError("NOT_FOUND", "no such project")
        return projects_dir() / project

    def get(self, project: str) -> dict:
        with self._lock:
            if project not in self._open:
                path = self.folder(project) / "project.json"
                if not path.exists():
                    raise DubError("NOT_FOUND", "no such project")
                # What a video from before some part of the program was there says nothing about.
                self._open[project] = {
                    "spoken": "vi",
                    "speaker": SPEAKERS[0],
                    "voices": {},
                    "spent": [],
                    "unrecorded": True,
                    **json.loads(path.read_text(encoding="utf-8")),
                }
            return self._open[project]

    def snapshot(self, project: str) -> dict:
        """A copy nobody else changes while it is being sent or worked on."""
        with self._lock:
            return json.loads(json.dumps(self.get(project)))

    def summaries(self) -> list[dict]:
        with self._lock:
            found = [path.parent.name for path in projects_dir().glob("*/project.json")]
            return sorted((summary(self.get(p)) for p in found if ID.fullmatch(p)), key=lambda p: -p["updated"])

    def receive(self, ending: str) -> tuple[str, Path]:
        """A place for a video that is being sent. It is no project until the person has said what to do with it."""
        for old in self._received().glob("*"):
            if time.time() - old.stat().st_mtime > A_DAY:  # its window was closed without a word
                shutil.rmtree(old, ignore_errors=True)
        video = uuid.uuid4().hex[:12]
        folder = self._received() / video
        folder.mkdir(parents=True)
        return video, folder / f"source{ending}"

    def received(self, video: str) -> Path:
        found = list((self._received() / video).glob("source.*")) if ID.fullmatch(video) else []
        if not found:
            raise DubError("NOT_FOUND", "no such video")
        return found[0]

    def drop(self, video: str) -> None:
        shutil.rmtree(self.received(video).parent, ignore_errors=True)

    @staticmethod
    def _received() -> Path:
        return projects_dir() / ".received"

    def create(
        self,
        name: str,
        source: str,
        targets: list[str],
        engine: str,
        consent: bool = False,
        spoken: str = "vi",
        speaker: str = SPEAKERS[0],
        received: str = "",
    ) -> dict:
        """A new project. `received` is a video sent before, whose folder becomes that of the project."""
        now = time.time()
        project = {
            "id": received or uuid.uuid4().hex[:12],
            "rev": 0,
            "name": name,
            "created": now,
            "updated": now,
            "source": source,
            "play": "",
            "duration": 0,
            "width": 16,
            "height": 9,
            "peaks": "",
            "bed": 1.0,
            "spoken": spoken,
            "engine": engine,
            "speaker": speaker,
            "voices": {},
            "consent": now if consent else None,
            "targets": targets,
            "lines": [],
            "dubs": {},
            "exports": {},
            "spent": [],
            "unrecorded": False,
        }
        with self._lock:
            folder = self.folder(project["id"])
            if received:
                replace(self.received(received).parent, folder)
            else:
                folder.mkdir(parents=True)
            self._open[project["id"]] = project
            self._save(project)
            return json.loads(json.dumps(project))

    def change(self, project: str, change: Callable[[dict], None]) -> None:
        """Runs `change` on a copy and keeps it only when it went through, so a refused edit leaves nothing behind."""
        with self._lock:
            changed = self.snapshot(project)
            change(changed)
            self._open[project] = changed
            self._save(changed)

    def _save(self, project: dict) -> None:
        project["rev"] += 1
        project["updated"] = time.time()
        path = self.folder(project["id"]) / "project.json"
        aside = path.with_suffix(".part")
        aside.write_text(json.dumps(project, ensure_ascii=False), encoding="utf-8")
        replace(aside, path)

    def remove(self, project: str) -> None:
        """Puts the project aside. It can be brought back until the program starts anew."""
        with self._lock:
            self.get(project)
            self._open.pop(project)
            aside = projects_dir() / ".removed"
            aside.mkdir(exist_ok=True)
            shutil.move(self.folder(project), aside / project)

    def restore(self, project: str) -> dict:
        with self._lock:
            folder, aside = self.folder(project), projects_dir() / ".removed" / project
            if not aside.exists():
                raise DubError("NOT_FOUND", "no such project")
            shutil.move(aside, folder)
            return summary(self.get(project))

    def empty_bin(self) -> None:
        for aside in (projects_dir() / ".removed", self._received()):
            shutil.rmtree(aside, ignore_errors=True)


def replace(old: Path, new: Path) -> None:
    for attempt in range(40):
        try:
            os.replace(old, new)
            return
        except PermissionError:  # Windows, while something such as a virus scanner still reads there
            if attempt == 39:
                raise
            time.sleep(0.05)


def summary(project: dict) -> dict:
    """What a list of projects shows of each."""
    said = {
        lang: sum(1 for line in project["lines"] if project["dubs"].get(lang, {}).get(line["id"], {}).get("take"))
        for lang in project["targets"]
    }
    return {
        **{key: project[key] for key in ("id", "name", "created", "updated", "duration", "targets")},
        "lines": len(project["lines"]),
        "said": said,
        "poster": bool(project["play"]),
        "spent": total(project),
    }


def voice_of(project: dict, lang: str) -> dict:
    """The voice a language of the video is said in: `engine` and `speaker`."""
    return project["voices"].get(lang) or {"engine": project["engine"], "speaker": project["speaker"]}


def key_of(project: dict, lang: str) -> str:
    return voice_key(**voice_of(project, lang), language=lang)


def take_in(dub: dict, key: str, lang: str) -> dict | None:
    """The take of a line in one voice: the one that was picked there, or the one that fits best."""
    takes = dub.get("takes", [])
    if picked := next((take for take in takes if take["id"] == dub.get("picks", {}).get(key)), None):
        return picked
    own = [take for take in takes if key_of_take(take, lang) == key]
    current = [take for take in own if take["text"] in (dub.get("text"), dub.get("other"))]
    return min(current or own, key=lambda take: take["duration"], default=None)


def use_take(dub: dict, take: dict) -> None:
    dub["take"] = take["id"]
    if take["text"] == dub.get("other"):  # it says the shorter of the two texts
        dub["text"], dub["other"] = dub["other"], dub["text"]


def change_voice(project: dict, lang: str, engine: str, speaker: str) -> None:
    """Every line of a language in another voice, as far as it was said in that. What was picked in the voice before is
    remembered, so that going back brings back the same."""
    before, after = key_of(project, lang), voice_key(engine, speaker, lang)
    project["voices"][lang] = {"engine": engine, "speaker": speaker}
    for dub in project["dubs"].get(lang, {}).values():
        now = next((take for take in dub.get("takes", []) if take["id"] == dub.get("take")), None)
        if now and key_of_take(now, lang) == before:
            dub.setdefault("picks", {}).setdefault(before, now["id"])
        if take := take_in(dub, after, lang):
            use_take(dub, take)
    if made := project["exports"].get(lang):
        made.setdefault("voice", before)


def tidy_lines(lines: list[dict], total: float) -> list[dict]:
    """In order of time, inside the video, none starting before the one before it ends."""
    tidy: list[dict] = []
    for line in sorted(lines, key=lambda line: line["start"]):
        start = max(min(line["start"], total - 0.2), tidy[-1]["end"] if tidy else 0.0, 0.0)
        end = min(total, max(line["end"], start + 0.2))
        if end - start >= 0.1:
            tidy.append({**line, "start": round(start, 2), "end": round(end, 2)})
    return tidy


def apply_news(project: dict, news: dict) -> None:
    """Writes what the working process found into the project."""
    match news["op"]:
        case "media":
            project.update({key: news[key] for key in ("duration", "width", "height", "play")})
        case "outline":
            project["peaks"] = news["peaks"]
        case "lines":
            found = [{"id": uuid.uuid4().hex[:8], "heard": news["heard"], **line} for line in news["lines"]]
            project["lines"] = tidy_lines(found, project["duration"])
            project["dubs"] = {}  # they belonged to the lines before
            outdate(project)
        case "translated":
            dubs = project["dubs"].setdefault(news["lang"], {})
            lines = {line["id"]: line for line in project["lines"]}
            for answer in news["lines"]:
                line = lines.get(answer["id"])
                if not line:  # taken away while it was being translated
                    continue
                # Words the recogniser heard are corrected; words a person typed are left as they are.
                if line["heard"] and answer["said"].strip():
                    line.update(text=answer["said"].strip(), heard=False)
                    line["unsure"] = [words for words in line.get("unsure", []) if words in line["text"]]
                dub = dubs.setdefault(line["id"], {})
                dub.update(text=answer["text"], other=answer["short"], mood=answer["mood"], of=line["text"])
            outdate(project, news["lang"])
        case "take":
            dub = project["dubs"].setdefault(news["lang"], {}).setdefault(news["line"], {})
            dub.setdefault("takes", []).append(news["take"])
            made_in = key_of_take(news["take"], news["lang"])
            if news["pick"]:
                dub.setdefault("picks", {})[made_in] = news["take"]["id"]
                # Another voice is made beside the one in use, which stays until the person changes it.
                if made_in == key_of(project, news["lang"]):
                    use_take(dub, news["take"])
                    outdate(project, news["lang"])
        case "exported":
            project["exports"][news["lang"]] = {
                "at": time.time(),
                "old": False,
                "voice": news["voice"],
                "files": news["files"],
            }
        case "asked":
            spend(project, news["stage"], news["lang"], uses=news["uses"])


def apply_edit(project: dict, edit: dict) -> None:
    """One change a person made. What the edit leaves out stays."""
    given = {key: value for key, value in edit.items() if value is not None}
    match edit["kind"]:
        case "lines":
            project["lines"] = tidy_lines(edit["lines"], project["duration"])
            outdate(project)
        case "dub":
            dub = project["dubs"].setdefault(edit["lang"], {}).setdefault(edit["line"], {})
            if given.get("take") and edit["take"] not in {take["id"] for take in dub.get("takes", [])}:
                raise DubError("BAD_EDIT", "no such take")
            dub.update({key: given[key] for key in ("text", "other", "mood", "take") if key in given})
            if "take" in given:
                # A take of another voice that was picked by hand belongs to this one from now on.
                dub.setdefault("picks", {})[key_of(project, edit["lang"])] = given.get("picked", given["take"])
            if "text" in given:
                # Whoever writes the translation has seen what it translates.
                dub["of"] = next((line["text"] for line in project["lines"] if line["id"] == edit["line"]), "")
            outdate(project, edit["lang"])
        case "project":
            if given.get("consent") and not project["consent"]:
                project["consent"] = time.time()
            whole = ("name", "bed", "spoken", "targets")
            project.update({key: given[key] for key in whole if key in given})
            if project["spoken"] in project["targets"]:
                raise DubError("BAD_EDIT", "a video is not dubbed into its own language")
            if "bed" in given:
                outdate(project)

        case "voice":
            allow_voice(project, edit["engine"], edit["lang"])
            change_voice(project, edit["lang"], edit["engine"], edit["speaker"])


def allow_voice(project: dict, engine: str, lang: str) -> None:
    voice_for(engine, lang)
    if engine in FOLLOWS and not project["consent"]:
        raise DubError("NO_CONSENT", "the person who speaks has to agree to a voice that follows theirs")


def outdate(project: dict, lang: str = "") -> None:
    """The finished files of a language, or of all, no longer say what the project says."""
    for made_in, made in project["exports"].items():
        if lang in ("", made_in):
            made["old"] = True
