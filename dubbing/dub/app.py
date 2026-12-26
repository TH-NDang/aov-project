"""The web side: the screen's files, its API, and the check on who may use it."""

import hashlib
import hmac
import tempfile
import threading
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Literal

from fastapi import FastAPI, Query, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field

from . import claude, models, names, sample, voice, work
from .config import DubError, keep_key, password, translate_model
from .jobs import Job, Jobs
from .store import Store, apply_edit

WEB = Path(__file__).parent / "web"
VIDEO_ENDINGS = {".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v", ".ts", ".flv"}
STATUS = {"NOT_FOUND": 404, "BAD_EDIT": 422, "NO_KEY": 409}
THIS_MACHINE = ("127.0.0.1", "localhost", "::1")

Language = Literal["vi", "en", "th", "id", "zh"]
EngineName = Literal["clone", "near", "light"]
SpeakerName = Literal["hai-dang", "truc-ly", "quang-son", "ngoc-tran", "minh-triet", "thuy-dung"]
VoiceName = Literal["voxcpm", "pocket", "supertonic", "vieneu"]
Mood = Literal["clear", "excited", "surprised", "playful", "calm", "warm"]
LineId = Annotated[str, Field(pattern=r"^[0-9a-f]{8}$")]


class LineEdit(BaseModel):
    id: LineId
    start: float = Field(ge=0)
    end: float = Field(ge=0)
    text: str = Field(max_length=2000)
    heard: bool = False
    unsure: list[Annotated[str, Field(max_length=200)]] = Field([], max_length=50)


class LinesEdit(BaseModel):
    kind: Literal["lines"]
    lines: list[LineEdit] = Field(max_length=5000)


class DubEdit(BaseModel):
    kind: Literal["dub"]
    lang: Language
    line: LineId
    text: str | None = Field(None, max_length=2000)
    other: str | None = Field(None, max_length=2000)
    mood: Mood | None = None
    take: str | None = Field(None, pattern=r"^([0-9a-f]{12})?$")


class ProjectEdit(BaseModel):
    kind: Literal["project"]
    name: str | None = Field(None, min_length=1, max_length=200)
    bed: float | None = Field(None, ge=0, le=2)
    spoken: Language | None = None
    targets: list[Language] | None = Field(None, min_length=1)
    engine: EngineName | None = None
    speaker: SpeakerName | None = None
    consent: Literal[True] | None = None


class Edits(BaseModel):
    edits: list[Annotated[LinesEdit | DubEdit | ProjectEdit, Field(discriminator="kind")]]


class JobAsk(BaseModel):
    kind: Literal["prepare", "translate", "speak", "export"]
    lang: Language | None = None
    lines: list[LineId] | None = None
    again: bool = False
    files: list[Literal["video", "sound", "subtitles"]] = ["video", "sound", "subtitles"]


class SetupAsk(BaseModel):
    voice: VoiceName


class SignIn(BaseModel):
    password: str


class KeyAsk(BaseModel):
    key: str = Field(min_length=8, max_length=400, pattern=r"^[\x21-\x7e]+$")


class NamesAsk(BaseModel):
    text: str = Field(max_length=20_000)


class VoiceAsk(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    lang: Language
    mood: Mood
    seed: int


def session_key() -> str:
    return hmac.new(password().encode(), b"dub-session", hashlib.sha256).hexdigest()


def create_app(local_only: bool = True, worker: list[str] | None = None) -> FastAPI:
    @asynccontextmanager
    async def life(app: FastAPI):
        app.state.store = Store()
        app.state.store.empty_bin()
        app.state.jobs = Jobs(app.state.store, worker)
        # The first look at each of these loads a big library; the first page should not wait for them.
        for look in (claude.ready, lambda: voice.blocked("voxcpm")):
            threading.Thread(target=look, daemon=True).start()
        yield
        app.state.jobs.close()

    app = FastAPI(title="Dubbing", lifespan=life, docs_url=None, redoc_url=None, openapi_url=None)

    def store() -> Store:
        return app.state.store

    def jobs() -> Jobs:
        return app.state.jobs

    @app.exception_handler(DubError)
    async def explained(_: Request, error: DubError) -> JSONResponse:
        return JSONResponse({"code": error.code, "detail": error.detail}, STATUS.get(error.code, 400))

    @app.middleware("http")
    async def guard(request: Request, call_next):
        refused = _refusal(request, local_only)
        answer = refused or await call_next(request)
        answer.headers["X-Content-Type-Options"] = "nosniff"
        answer.headers["X-Frame-Options"] = "DENY"
        answer.headers["Referrer-Policy"] = "same-origin"
        return answer

    @app.post("/api/sign-in")
    def sign_in(ask: SignIn, request: Request) -> Response:
        time.sleep(0.5)  # makes guessing slow
        if not password() or not hmac.compare_digest(ask.password.encode(), password().encode()):
            return JSONResponse({"code": "WRONG_PASSWORD"}, 401)
        answer = JSONResponse({"ok": True})
        secure = "https" in (request.url.scheme, request.headers.get("x-forwarded-proto"))
        answer.set_cookie("dub", session_key(), max_age=30 * 86_400, httponly=True, samesite="strict", secure=secure)
        return answer

    @app.get("/api/state")
    def state() -> dict:
        def shown(name: str) -> dict:
            need = models.missing(voice.files_for(name))
            return {
                "id": name,
                "engines": voice.VOICES[name].engines,
                "languages": voice.VOICES[name].languages,
                "ready": not need,
                "download": sum(models.MODELS[model].size for model in need),
                "elsewhere": voice.elsewhere(name),
                "blocked": voice.blocked(name),
            }

        return {
            "voices": [shown(name) for name in voice.VOICES],
            "translate": {"ready": claude.ready(), "model": translate_model(), "here": local_only},
            "sample": sample.there(),
            "jobs": jobs().shown(""),
        }

    @app.put("/api/key")
    def put_key(ask: KeyAsk) -> dict:
        """The key is written down on this machine and never sent back. A server gets its key when it is started."""
        if not local_only:
            raise DubError("NOT_HERE", "set ANTHROPIC_API_KEY where the program is started")
        claude.check_key(ask.key)
        keep_key(ask.key)
        return {"ok": True}

    @app.get("/api/names")
    def read_names() -> dict:
        return {"text": names.own_text()}

    @app.put("/api/names")
    def write_names(ask: NamesAsk) -> dict:
        """Names of this channel, which are listened for and spelled this way in every video from now on."""
        names.keep_own(ask.text)
        return {"text": names.own_text()}

    @app.post("/api/setup")
    def setup(ask: SetupAsk) -> dict:
        return jobs().add(Job("setup", engine=ask.voice)).news()

    @app.get("/api/projects")
    def projects() -> list[dict]:
        at_work = jobs().shown()
        return [{**p, "jobs": [job for job in at_work if job["project"] == p["id"]]} for p in store().summaries()]

    @app.post("/api/projects")
    async def create(
        request: Request,
        name: Annotated[str, Query(min_length=1, max_length=200)],
        targets: Annotated[list[Language], Query(min_length=1)],
        spoken: Language = "vi",
        engine: EngineName = "clone",
        speaker: SpeakerName = "hai-dang",
        consent: bool = False,
    ) -> dict:
        """The video itself is the body, so that a big file goes straight to the disk."""
        file = Path(name)
        if file.suffix.lower() not in VIDEO_ENDINGS:
            raise DubError("NOT_A_VIDEO", "not a kind of video known here")
        if engine in voice.FOLLOWS and not consent:
            raise DubError("NO_CONSENT", "the person who speaks has to agree to a voice that follows theirs")
        if spoken in targets:
            raise DubError("BAD_EDIT", "a video is not dubbed into its own language")
        source, languages = f"source{file.suffix.lower()}", list(dict.fromkeys(targets))
        project = store().create(file.stem, source, languages, engine, consent, spoken, speaker)
        try:
            with (store().folder(project["id"]) / project["source"]).open("wb") as out:
                async for block in request.stream():
                    await run_in_threadpool(out.write, block)
        except BaseException:  # the browser went away in the middle
            store().remove(project["id"])
            raise
        jobs().add(Job("prepare", project["id"], onward=True))
        return project

    @app.post("/api/sample")
    def add_sample() -> dict:
        if not sample.there():
            raise DubError("NOT_FOUND", "no sample here")
        return sample.add(store())

    @app.get("/api/projects/{project}")
    def read(project: str) -> dict:
        return store().snapshot(project)

    @app.get("/api/projects/{project}/pulse")
    def pulse(project: str) -> dict:
        """Asked again and again while work goes on: whether the project changed, and how far the work is."""
        return {"rev": store().get(project)["rev"], "jobs": jobs().shown(project)}

    @app.patch("/api/projects/{project}")
    def edit(project: str, ask: Edits) -> dict:
        def change(current: dict) -> None:
            for one in ask.edits:
                apply_edit(current, one.model_dump())

        store().change(project, change)
        return store().snapshot(project)

    @app.delete("/api/projects/{project}")
    def remove(project: str) -> dict:
        store().get(project)
        jobs().stop_project(project)
        store().remove(project)
        return {"ok": True}

    @app.post("/api/projects/{project}/restore")
    def restore(project: str) -> dict:
        return store().restore(project)

    @app.post("/api/projects/{project}/jobs")
    def add_job(project: str, ask: JobAsk) -> dict:
        current = store().get(project)
        if ask.kind != "prepare" and not ask.lang:
            raise DubError("BAD_EDIT", "which language?")
        if ask.kind == "translate" and not claude.ready():
            raise DubError("NO_KEY", "not signed in to the Claude API")
        lines = ask.lines if ask.lines is not None else [line["id"] for line in current["lines"]]
        job = Job(ask.kind, project, ask.lang or "", lines, current["engine"], ask.again, ask.files)
        job.onward = ask.kind == "prepare"
        return jobs().add(job).news()

    @app.delete("/api/jobs/{job}")
    def stop_job(job: str) -> dict:
        jobs().stop(job)
        return {"ok": True}

    @app.get("/api/projects/{project}/media/{what}")
    def media_file(project: str, what: Literal["play", "bed", "poster"]) -> FileResponse:
        current = store().get(project)
        name = {"play": current["play"], "bed": "bed.m4a", "poster": "poster.jpg"}[what]
        return _file(store().folder(project) / (name or "none"))

    @app.get("/api/projects/{project}/takes/{take}")
    def take_file(project: str, take: str, pace: Annotated[float, Query(ge=1, le=2)] = 1) -> FileResponse:
        folder = store().folder(project)
        if not (take.isalnum() and (folder / "takes" / f"{take}.wav").exists()):
            raise DubError("NOT_FOUND", "no such take")
        answer = _file(work.paced(folder, take, round(pace, 3)))
        answer.headers["Cache-Control"] = "private, max-age=31536000, immutable"
        return answer

    @app.get("/api/projects/{project}/exports/{name}")
    def export_file(project: str, name: str) -> FileResponse:
        current = store().get(project)
        if name not in {file["name"] for made in current["exports"].values() for file in made["files"]}:
            raise DubError("NOT_FOUND", "no such file")
        return FileResponse(store().folder(project) / "exports" / name, filename=f"{current['name']}.{name}")

    @app.post("/api/voice")
    async def speak_for_other(request: Request) -> Response:
        """A line for another machine running this program: what to say as JSON, then the recording to follow."""
        body = await request.body()
        size = int.from_bytes(body[:4], "big")
        ask = VoiceAsk.model_validate_json(body[4 : 4 + size])
        recording = body[4 + size :]
        with tempfile.TemporaryDirectory(prefix="dub-") as aside:
            target = Path(aside) / "said.wav"
            extra = {"text": ask.text, "mood": ask.mood, "seed": ask.seed, "target": str(target)}
            if recording:
                extra["reference"] = str(Path(aside) / "reference.wav")
                Path(extra["reference"]).write_bytes(recording)
            job = jobs().add(Job("voice", lang=ask.lang, extra=extra))
            await run_in_threadpool(jobs().wait, job, 600)
            return Response(target.read_bytes(), media_type="audio/wav")

    @app.get("/{path:path}")
    def screen(path: str) -> FileResponse:
        if path.startswith("api/"):
            raise DubError("NOT_FOUND", "no such address")
        asked = (WEB / path).resolve()
        inside = asked.is_relative_to(WEB.resolve()) and asked.is_file()
        answer = FileResponse(asked if inside else WEB / "index.html")
        # The names of the built files change with their content; the page itself is asked for every time.
        answer.headers["Cache-Control"] = "max-age=31536000, immutable" if path.startswith("assets/") else "no-cache"
        return answer

    return app


def _refusal(request: Request, local_only: bool) -> JSONResponse | None:
    if local_only and request.url.hostname not in THIS_MACHINE:
        # Another site pointing its own name at this machine must not reach the program through the browser.
        return JSONResponse({"code": "WRONG_HOST"}, 403)
    if not request.url.path.startswith("/api/"):
        return None
    # A header no other site can add without being let in keeps forms of other sites from changing anything here.
    if request.method not in ("GET", "HEAD") and "x-dub" not in request.headers:
        return JSONResponse({"code": "WRONG_CALLER"}, 403)
    if password() and request.url.path != "/api/sign-in":
        known = hmac.compare_digest(request.cookies.get("dub", "").encode(), session_key().encode())
        machine = hmac.compare_digest(request.headers.get("x-dub-password", "").encode(), password().encode())
        if not (known or machine):
            return JSONResponse({"code": "SIGN_IN"}, 401)
    return None


def _file(path: Path) -> FileResponse:
    if not path.is_file():
        raise DubError("NOT_FOUND", "no such file")
    return FileResponse(path)
