"""The queue: one job at a time, in a process that is started when there is work and let go when there is none."""

import ctypes
import json
import os
import subprocess
import sys
import threading
import time
import uuid
from collections import deque
from dataclasses import asdict, dataclass, field
from pathlib import Path

from . import claude
from .config import KEY, DubError, home
from .costs import spend
from .store import Store, apply_news, voice_of
from .voice import voice_key

IDLE = 60
"""Seconds without work after which the process ends and gives its memory back."""
SOON = 5
"""The same for work that comes once in a while."""
ONCE = ("prepare", "setup", "export")
"""Kinds of which a second one, asked for while the first is still there, is the first."""


@dataclass(eq=False)
class Job:
    kind: str
    project: str = ""
    lang: str = ""
    lines: list[str] = field(default_factory=list)
    engine: str = ""
    """The kind of voice; of a setup, the model that is fetched."""
    speaker: str = ""
    again: bool = False
    files: list[str] = field(default_factory=list)
    onward: bool = False
    """A new video goes on by itself after its lines are found: translated, then said."""
    extra: dict = field(default_factory=dict)
    id: str = field(default_factory=lambda: uuid.uuid4().hex[:12])
    state: str = "waiting"
    stage: str = ""
    done: float = 0
    total: float = 0
    line: str = ""
    code: str = ""
    detail: str = ""
    since: float = 0
    """When the step under way began, for the time that is left."""

    @property
    def over(self) -> bool:
        return self.state in ("done", "failed", "stopped")

    def news(self) -> dict:
        shown = asdict(self)
        for hidden in ("extra", "since", "onward", "again"):
            shown.pop(hidden)
        spent = awake() - self.since
        running = self.state == "running" and self.done and self.total and spent > 3
        return {**shown, "left": round(spent / self.done * (self.total - self.done)) if running else None}


class Jobs:
    def __init__(self, store: Store, worker: list[str] | None = None, idle: float = IDLE):
        self.store = store
        self._idle = idle
        self._command = worker or [sys.executable, "-m", "dub.worker"]
        self._waiting: deque[Job] = deque()
        self._recent: deque[Job] = deque(maxlen=60)
        self._running: Job | None = None
        self._process: subprocess.Popen | None = None
        self._key: str | None = None
        self._wake = threading.Condition()
        self._closed = False
        threading.Thread(target=self._loop, name="dub-jobs", daemon=True).start()

    def add(self, job: Job) -> Job:
        with self._wake:
            for other in [*([self._running] if self._running else []), *self._waiting]:
                same = (other.kind, other.project, other.lang, other.engine) == (
                    job.kind,
                    job.project,
                    job.lang,
                    job.engine,
                )
                if job.kind in ONCE and same and not other.over:
                    return other
            # A new try puts the failed one of its kind away.
            for other in self._recent:
                if other.state == "failed" and (other.kind, other.project) == (job.kind, job.project):
                    other.state = "stopped"
            self._waiting.append(job)
            self._recent.append(job)
            self._wake.notify_all()
        return job

    def shown(self, project: str | None = None) -> list[dict]:
        """Jobs worth showing: under way, waiting, or failed and not yet put away."""
        with self._wake:
            jobs = [job for job in self._recent if job.kind != "voice" and project in (None, job.project)]
            return [job.news() for job in jobs if job.state in ("running", "waiting", "failed")]

    def stop(self, job_id: str) -> None:
        """Stops a job, or puts a failed one away."""
        with self._wake:
            for job in self._recent:
                if job.id == job_id:
                    self._stop(job)

    def stop_project(self, project: str) -> None:
        """Stops everything about a project and waits until nothing uses its files."""
        with self._wake:
            for job in self._recent:
                if job.project == project:
                    self._stop(job)
            self._wake.wait_for(lambda: not self._running or self._running.project != project, 10)

    def _stop(self, job: Job) -> None:
        if job.state in ("done", "stopped"):
            return
        if job in self._waiting:
            self._waiting.remove(job)
        job.state = "stopped"
        if job is self._running and self._process:
            self._process.kill()

    def wait(self, job: Job, seconds: float) -> None:
        with self._wake:
            self._wake.wait_for(lambda: job.over, seconds)
        if job.state != "done":
            raise DubError(job.code or "FAILED", job.detail or job.state)

    def close(self) -> None:
        with self._wake:
            self._closed = True
            self._wake.notify_all()
            if self._process:
                self._process.kill()

    def _loop(self) -> None:
        while True:
            with self._wake:
                self._wake.wait_for(lambda: self._waiting or self._closed, self._idle if self._process else None)
                if self._closed:
                    return
                if not self._waiting:
                    self._let_go()
                    continue
                job = self._running = self._waiting.popleft()
                job.state, job.since = "running", awake()
            code, detail = "", ""
            try:
                try:
                    self._run(job)
                finally:
                    self._note_time(job)
            except DubError as error:
                code, detail = error.code, error.detail
            except Exception as error:  # a job must never take the queue down with it
                code, detail = "FAILED", f"{type(error).__name__}: {error}"
            with self._wake:
                self._running = None
                if job.state == "running":
                    job.state, job.code, job.detail = ("failed" if code else "done"), code, detail
                if job.state == "done" and job.onward:
                    self._go_on(job)
                self._wake.notify_all()

    def _go_on(self, job: Job) -> None:
        project = self.store.get(job.project)
        lines = [line["id"] for line in project["lines"]]
        if claude.ready():
            for lang in project["targets"]:
                self.add(Job("translate", job.project, lang, lines))
                self.add(Job("speak", job.project, lang, lines, **voice_of(project, lang)))

    def _note_time(self, job: Job) -> None:
        """Writes down how long the step that ends here took. Fetching a model is no work on this video."""
        if not job.project or job.stage in ("", "download"):
            return
        said = voice_key(job.engine, job.speaker, job.lang) if job.stage == "speak" else ""
        seconds = awake() - job.since
        self.store.change(job.project, lambda project: spend(project, job.stage, job.lang, said, seconds))

    def _run(self, job: Job) -> None:
        told = ("kind", "lang", "lines", "engine", "speaker", "again", "files")
        task = {key: getattr(job, key) for key in told} | job.extra
        if job.project:
            # The project as it is when its turn comes: a line changed while waiting is said as it now reads.
            task |= {"project": self.store.snapshot(job.project), "folder": str(self.store.folder(job.project))}
        process = self._start()
        try:
            process.stdin.write(json.dumps(task).encode() + b"\n")
            process.stdin.flush()
        except OSError as error:
            self._let_go()
            raise DubError("FAILED", "the working process is gone") from error
        for line in process.stdout:
            news = json.loads(line)
            event = news.pop("event")
            if event == "progress":
                if news["stage"] != job.stage:
                    self._note_time(job)
                    job.since = awake()
                job.stage, job.done, job.total, job.line = (
                    news["stage"],
                    news["done"],
                    news["total"],
                    news.get("line", ""),
                )
            elif event == "change" and job.state == "running":
                self.store.change(job.project, lambda project, news=news: apply_news(project, news))
            elif event == "failed":
                note_failure(job, news)
                raise DubError(news["code"], news["detail"])
            elif event == "done":
                return
        # It ended without an answer: stopped by a person, or by the system when memory ran out.
        code = process.wait()
        self._let_go()
        if job.state == "running":
            note_failure(job, {"code": "NO_MEMORY", "detail": f"the working process ended with {code & 0xFFFFFFFF:#x}"})
        raise DubError("NO_MEMORY", "the working process was ended by the system")

    def _start(self) -> subprocess.Popen:
        key = os.environ.get(KEY)
        if key != self._key:  # the process knows only the key it was started with
            self._let_go()
        if not self._process or self._process.poll() is not None:
            self._key = key
            self._process = subprocess.Popen(
                self._command,
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                cwd=Path(__file__).resolve().parents[1],
            )
        return self._process

    def _let_go(self) -> None:
        if self._process:
            self._process.kill()
            self._process.wait()
            self._process = None


def awake() -> float:
    """A clock in seconds that stands still while the machine sleeps, as it already does outside of Windows."""
    if sys.platform != "win32":
        return time.monotonic()
    ticks = ctypes.c_ulonglong()
    ctypes.windll.kernel32.QueryUnbiasedInterruptTime(ctypes.byref(ticks))
    return ticks.value / 1e7


def note_failure(job: Job, news: dict) -> None:
    """Kept in a file, so that what went wrong can still be read after the window is closed."""
    with (home() / "errors.log").open("a", encoding="utf-8") as log:
        log.write(f"{time.strftime('%Y-%m-%d %H:%M:%S')} {job.kind}/{job.stage} {job.project} {news['code']}\n")
        log.write(f"{news.get('trace') or news['detail']}\n\n")
