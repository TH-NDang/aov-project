"""The slow work, one job at a time. Runs in a process of its own, so it can be stopped at once and frees its memory."""

import json
import math
import shutil
import sys
import tempfile
import time
import uuid
from collections.abc import Callable
from pathlib import Path

import soundfile as sf

from . import claude, fit, listen, media, models, split, tongue, translate, voice
from .config import SAMPLE_RATE, DubError
from .store import voice_of

Emit = Callable[..., None]
TRIES = [("text", 0), ("text", 1), ("other", 2), ("other", 3)]


class Work:
    def __init__(self, emit: Emit):
        self.emit = emit
        self.voices = voice.Voices()

    def do(self, task: dict) -> None:
        getattr(self, task["kind"])(task)

    def _step(self, stage: str) -> Callable[..., None]:
        last = 0.0

        def progress(done: float, total: float, **more: object) -> None:
            nonlocal last
            now = time.monotonic()
            if done >= total or now - last > 0.25:
                last = now
                self.emit("progress", stage=stage, done=done, total=total, **more)

        self.emit("progress", stage=stage, done=0, total=0)
        return progress

    def _spent(self, stage: str, lang: str = "") -> translate.Spent:
        return lambda uses: self.emit("change", op="asked", stage=stage, lang=lang, uses=uses)

    def _have(self, names: list[str]) -> None:
        if models.missing(names):
            models.fetch(names, self._step("download"))

    def setup(self, task: dict) -> None:
        self._have(voice.files_for(task["engine"]))

    def recognise(self, task: dict) -> None:
        """Tells what is spoken in a video nobody has said anything about yet."""
        self._have(models.parts_of(models.TONGUE))
        guess = tongue.recognise(Path(task["video"]), self._step("recognise"))
        Path(task["target"]).write_text(json.dumps(guess), encoding="utf-8")

    def prepare(self, task: dict) -> None:
        """Opens the video, takes the voice out of its sound and writes down what is said. A step whose file is there
        from an earlier try is not done again."""
        folder = Path(task["folder"])
        source = folder / task["project"]["source"]
        self._step("open")
        info = media.probe(source)
        if not info["playable"]:
            once(folder / "play.mp4", lambda file: media.playable_copy(source, file))
        once(folder / "poster.jpg", lambda file: media.poster(source, min(info["duration"] * 0.2, 20), file))
        self.emit(
            "change",
            op="media",
            duration=info["duration"],
            width=info["width"],
            height=info["height"],
            play=source.name if info["playable"] else "play.mp4",
        )

        spoken = task["project"]["spoken"]
        hears = ["words-vi"] if spoken == "vi" else models.parts_of(models.WORDS_ABROAD)
        self._have(["separate", "speech", *hears])
        said, bed, whole = folder / "voice.wav", folder / "bed.wav", folder / "whole.wav"
        # The whole sound is there only while it is being split.
        if whole.exists() or not (said.exists() and bed.exists()):
            media.run("-i", source, "-map", "0:a:0", "-ac", 2, "-ar", split.RATE, whole)
            split.separate(whole, said, bed, self._step("separate"))
            whole.unlink()
        once(folder / "bed.m4a", lambda file: media.bed_copy(bed, file))
        self.emit("change", op="outline", peaks=media.peaks(media.samples(said), 16_000))
        # Asked to write it down anew: the names it listens for may have changed since.
        heard = folder / "heard.json"
        if task["again"]:
            heard.unlink(missing_ok=True)
        once(
            heard,
            lambda file: file.write_text(
                json.dumps(listen.words(said, spoken, self._step("listen"))), encoding="utf-8"
            ),
        )
        self.emit("change", op="lines", **self._script(json.loads(heard.read_text(encoding="utf-8")), spoken))

    def _script(self, heard: listen.Heard, spoken: str) -> dict:
        """The lines of the narrator: whole sentences when Claude can be asked, cut at the pauses otherwise."""
        if claude.ready():
            try:
                words = [word for line in heard["lines"] for word in line]
                lines = translate.sentences(
                    words, spoken, self._step("sentences"), heard["otherwise"], self._spent("sentences")
                )
                return {"lines": lines, "heard": False}
            except DubError as error:
                # Not worth stopping for: what is wrong is told when the lines are translated.
                print(f"lines are cut at the pauses: {error.code} {error.detail}", file=sys.stderr)
        return {"lines": [listen.as_line(line, spoken) for line in heard["lines"]], "heard": True}

    def translate(self, task: dict) -> None:
        progress = self._step("translate")

        def done(answers: list[dict], count: int, total: int) -> None:
            self.emit("change", op="translated", lang=task["lang"], lines=answers)
            progress(count, total)

        project, lang = task["project"], task["lang"]
        before = {line: dub.get("text", "") for line, dub in project["dubs"].get(lang, {}).items()}
        wanted, spent = set(task["lines"]), self._spent("translate", lang)
        translate.translate(project["lines"], project["spoken"], lang, wanted, done, before, spent)

    def speak(self, task: dict) -> None:
        """Says each line in the time it has: another try, then the shorter of its texts, then a little faster."""
        folder, project, lang, engine = Path(task["folder"]), task["project"], task["lang"], task["engine"]
        self._have(voice.files_for(voice.voice_for(engine, lang)))
        progress = self._step("speak")
        lines, dubs = project["lines"], project["dubs"].get(lang, {})
        wanted = [
            index
            for index, line in enumerate(lines)
            if line["id"] in task["lines"] and dubs.get(line["id"], {}).get("text", "").strip()
        ]
        (folder / "takes").mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(prefix="dub-") as aside:
            for count, index in enumerate(wanted):
                line = lines[index]
                # Always told, unlike other steps: the screen marks the line that is being made.
                self.emit("progress", stage="speak", done=count, total=len(wanted), line=line["id"])
                original = None
                if engine in voice.FOLLOWS:
                    original = Path(aside) / f"{line['id']}.wav"
                    listen.reference(folder / "voice.wav", line["start"], line["end"], original)
                room = fit.slot(lines, index, project["duration"])
                self._say_line(task, folder / "takes", line["id"], dubs[line["id"]], room, original)
            progress(len(wanted), len(wanted))

    def _say_line(self, task: dict, takes: Path, line: str, dub: dict, room: float, original: Path | None) -> None:
        engine, speaker, lang = task["engine"], task["speaker"], task["lang"]
        own = voice.voice_key(engine, speaker, lang)
        already = sum(voice.key_of_take(take, lang) == own for take in dub.get("takes", []))
        mood = dub.get("mood") or "clear"
        shorter = 0 < len(dub.get("other") or "") < len(dub["text"])
        best = math.inf
        for version, seed in TRIES:
            if version == "other" and not shorter:
                continue
            # The same words again come out about a tenth longer or shorter. Where that is not enough, others are said.
            if version == "text" and shorter and fit.LIMIT < best < math.inf:
                continue
            text = dub[version]
            # Half a second is about what the silence around a take comes to.
            useless = best * room + 0.5
            ask = voice.Ask(text, lang, mood, 21 + already + seed, original, speaker, useless)
            sound, rate = self.voices.say(engine, ask)
            if not len(sound):
                continue
            sound = media.tidy_take(sound, rate)
            take = {
                "id": uuid.uuid4().hex[:12],
                "text": text,
                "engine": engine,
                "mood": mood,
                "speaker": speaker,
                "duration": round(len(sound) / SAMPLE_RATE, 3),
                "peaks": media.peaks(sound, SAMPLE_RATE),
            }
            sf.write(takes / f"{take['id']}.wav", sound, SAMPLE_RATE, subtype="PCM_16")
            pace = take["duration"] / room
            better = pace < best
            best = min(best, pace)
            self.emit("change", op="take", lang=lang, line=line, take=take, pick=better)
            # Asked for another take of a line that has one: one is made, whatever its length.
            if pace <= fit.EASY or (task["again"] and already):
                break

    def export(self, task: dict) -> None:
        folder, project, lang = Path(task["folder"]), task["project"], task["lang"]
        progress = self._step("export")
        lines, dubs = project["lines"], project["dubs"].get(lang, {})
        parts, said = [], []
        for index, line in enumerate(lines):
            dub = dubs.get(line["id"], {})
            take = next((t for t in dub.get("takes", []) if t["id"] == dub.get("take")), None)
            if not take:
                continue
            room = fit.slot(lines, index, project["duration"])
            pace = fit.rate(take["duration"], room)
            lasts = min(take["duration"] / pace, room)
            parts.append((line["start"], paced(folder, take["id"], pace), room))
            said.append((line["start"], line["start"] + lasts, take["text"]))
        if not parts:
            raise DubError("NOTHING_SAID", "no line has a voice yet")
        out = folder / "exports"
        out.mkdir(exist_ok=True)
        steps = 3
        made = []
        with tempfile.TemporaryDirectory(prefix="dub-") as aside:
            track, mixed = Path(aside) / "voice.wav", Path(aside) / "sound.m4a"
            media.voice_track(parts, project["duration"], track)
            progress(1, steps)
            media.mix(track, folder / "bed.wav", project["bed"], mixed)
            progress(2, steps)
            if "video" in task["files"]:
                made.append(out / f"{lang}.mp4")
                media.with_sound(folder / project["source"], mixed, lang, made[-1])
            if "sound" in task["files"]:
                made.append(out / f"{lang}.m4a")
                shutil.copyfile(mixed, made[-1])
            if "subtitles" in task["files"]:
                made.append(out / f"{lang}.srt")
                made[-1].write_text(srt(said), encoding="utf-8", newline="\n")
        progress(steps, steps)
        files = [{"name": file.name, "size": file.stat().st_size} for file in made]
        said_by = voice.voice_key(**voice_of(project, lang), language=lang)
        self.emit("change", op="exported", lang=lang, voice=said_by, files=files)

    def voice(self, task: dict) -> None:
        """One line for another machine that has no graphics card."""
        self._have(voice.files_for(voice.voice_for("clone", task["lang"])))
        reference = Path(task["reference"]) if task.get("reference") else None
        sound, rate = self.voices.say(
            "clone", voice.Ask(task["text"], task["lang"], task["mood"], task["seed"], reference)
        )
        sf.write(task["target"], sound, rate, subtype="PCM_16")


def once(target: Path, make: Callable[[Path], object]) -> Path:
    """A file made by an earlier try is used again. It gets its name when it is finished, so half a file never is."""
    if not target.exists():
        aside = target.with_name(f"part-{target.name}")
        make(aside)
        aside.replace(target)
    return target


def paced(folder: Path, take: str, pace: float) -> Path:
    """The file of a take at a pace; made once, since the screen and the finished file ask for the same one."""
    original = folder / "takes" / f"{take}.wav"
    if pace <= 1.001:
        return original
    quicker = folder / "takes" / f"{take}@{round(pace * 1000)}.wav"
    return once(quicker, lambda file: media.faster(original, pace, file))


def srt(said: list[tuple[float, float, str]]) -> str:
    def clock(seconds: float) -> str:
        whole = round(seconds * 1000)
        return f"{whole // 3_600_000:02}:{whole // 60_000 % 60:02}:{whole // 1000 % 60:02},{whole % 1000:03}"

    return "\n".join(f"{n}\n{clock(start)} --> {clock(end)}\n{text}\n" for n, (start, end, text) in enumerate(said, 1))
