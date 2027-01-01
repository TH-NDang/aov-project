"""A trial of live subtitles: a video file is played as if it were on the air, and what is said in another language than
the viewer's appears under it, translated, a few seconds later.

    uv run live/live.py

The sound is only let in as the clock runs, never ahead of it, so the delay on the screen is the real one."""

import json
import queue
import statistics
import sys
import tempfile
import threading
import time
import webbrowser
from concurrent.futures import Future, ThreadPoolExecutor
from pathlib import Path

import numpy as np
import uvicorn
from ears import FOLDER, RATE, ThaiEars, written
from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse

from dub import claude, costs, listen, media, models, names, tongue
from dub.config import LANGUAGES, DubError, translate_model

HERE = Path(__file__).resolve().parent
PORT = 8791

LOOK = 0.25
"""Seconds between two looks at what has come in."""
PAUSE = 0.45
"""Silence that ends a piece."""
SHORTEST, LONGEST = 1.5, 6.0
"""Seconds of speech in a piece. A shorter one says too little to be translated alone, a longer one comes too late."""
PHRASE = 2.5
"""Seconds of speech from which a piece may end between two phrases, without a pause."""
SETTLED = 0.5
EMPTY = 2.0
"""Sound without words kept in front of the next piece."""
THAI, FOREIGN = 0.7, 0.55
"""How sure the Thai recogniser is on average of what is Thai, and of what is not. Of short pieces of real voices, most
with the game behind them, 47 of 60 Thai ones were above 0.72 and 1 of 300 in other languages; no Thai one below 0.6.
What is in between is asked of Whisper."""
TURN = 6
"""Sounds on both sides of a place where one language gives way to another."""
SAME = 2.0
"""How much likelier the language of the piece before is than a change."""
BEFORE = 4
"""Pieces before this one that Claude sees again, for names and for sentences that go on."""

RULES = """\
You translate the live commentary of a broadcast of the mobile game Arena of Valor (Liên Quân Mobile in Vietnam, RoV in
Thailand, 傳說對決 in Taiwan) into {to}, as subtitles that appear seconds after the words.

You get what a speech recogniser heard in the last few seconds. It knows the language well and the game badly: names of
heroes, items, teams and players come out as plain words that sound alike. Put them right from the list below where that
makes sense, and write a name the way the list has it after "=". Pieces are cut at pauses, so one may begin or end in
the middle of a sentence: translate what is there, so that it reads on from the subtitle before it, and add nothing.

Answer with the subtitle of the piece after "now:" and nothing else: short and natural, as players of that country
speak, numbers in digits. If the piece holds nothing worth a subtitle, such as a laugh or noise, answer with a single
dash.

{names}"""


def name_list(spoken: str, to: str) -> str:
    """Every name, and after "=" what viewers call it where that is something else."""
    lines = []
    for kind, title in names.KINDS.items():
        shown = []
        for name in names.known():
            if name.kind != kind:
                continue
            theirs = name.called(spoken)
            same = kind in names.SAID_AS_IS or theirs == (name.there(to),)
            shown.append(" / ".join(theirs) + ("" if same else f" = {name.there(to)}"))
        if shown:
            lines.append(f"{title}: {'; '.join(shown)}")
    return "\n".join(lines)


class Translator:
    def __init__(self) -> None:
        self._client = None
        self.uses: list[dict] = []

    def __call__(self, text: str, spoken: str, to: str, before: list[tuple[str, str]]) -> str:
        import anthropic

        if self._client is None:
            claude.ready()  # reads the key the dubbing program keeps
            self._client = anthropic.Anthropic()
        rules = RULES.format(to=LANGUAGES[to], names=name_list(spoken, to))
        asked = [f"before: {said}\nsubtitle: {shown}" for said, shown in before[-BEFORE:]]
        with self._client.beta.messages.stream(
            model=translate_model(),
            max_tokens=2_000,
            output_config={"effort": "low"},
            system=[{"type": "text", "text": rules, "cache_control": {"type": "ephemeral"}}],
            messages=[{"role": "user", "content": "\n\n".join([*asked, f"now: {text}"])}],
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        ) as coming:
            reply = coming.get_final_message()
        self.uses.append(costs.used(reply.model, reply.usage))
        said = ""
        for block in reply.content:  # what a model wrote before it declined is left out
            said = "" if block.type == "fallback" else said + (block.text if block.type == "text" else "")
        said = " ".join(said.split())
        return "" if said in ("-", "–", "—") else said


class Hearing:
    """The models, loaded once. Thai has a quick one; the others use the recognisers of the dubbing program."""

    def __init__(self) -> None:
        self.thai = ThaiEars()
        self.tongue = tongue.Ears(models.models_dir() / models.TONGUE)
        self._slow: dict[str, object] = {}
        # The first run of a model is slow; it should not be the first sentence of a broadcast.
        self.thai.hear(np.zeros(RATE, np.float32))
        self.tongue.languages(np.zeros(RATE, np.float32))

    def language(self, sound: np.ndarray, sure: float, last: str | None) -> str | None:
        if sure >= THAI:
            return "th"
        likely: dict[str, float] = {}
        for language, share in self.tongue.languages(sound).items():
            language = tongue.KIN.get(language, language)
            if language in tongue.OURS and (language != "th" or sure >= FOREIGN):
                likely[language] = likely.get(language, 0) + share * (SAME if language == last else 1)
        best = max(likely, key=likely.__getitem__)
        return best if likely[best] >= tongue.HEARD else None

    def slowly(self, sound: np.ndarray, spoken: str) -> str:
        which = "vi" if spoken == "vi" else "abroad"
        if which not in self._slow:
            wanted = ["words-vi"] if which == "vi" else models.parts_of(models.WORDS_ABROAD)
            models.fetch(wanted, lambda *_: None)
            self._slow[which] = listen._recogniser() if which == "vi" else listen._recogniser_abroad()
        heard = listen._hear(self._slow[which], sound, listen.CALLED.get(spoken, ""))
        return heard.text.strip().lower() if which == "vi" else heard.text.strip()


class Broadcast:
    """One video on the air. What comes of it is put into `news`, in order."""

    def __init__(self, sound: np.ndarray, to: str, hearing: Hearing, translate: Translator):
        self.to, self.news = to, queue.Queue()
        self._sound, self._hearing, self._translate = sound, hearing, translate
        self._begun = time.monotonic()
        self._stopped = threading.Event()
        self._last: str | None = None
        self._before: list[tuple[str, str]] = []
        self._delays: list[float] = []
        self._first_use = len(translate.uses)
        self._speaking = ThreadPoolExecutor(1)
        threading.Thread(target=self._run, daemon=True).start()

    def now(self) -> float:
        return time.monotonic() - self._begun

    def stop(self) -> None:
        self._stopped.set()

    def _run(self) -> None:
        length, cut = len(self._sound) / RATE, 0.0
        pieces: list[Future] = []
        while not self._stopped.is_set():
            here = min(self.now(), length)
            part = self._part(cut, here)
            sounds = self._hearing.thai.hear(part) if len(part) >= RATE // 2 else []
            over = here >= length
            if not sounds:
                cut = max(cut, here - EMPTY)
            else:
                end = self._end(sounds, cut, here, over)
                if end is not None:
                    said = [sound for sound in sounds if cut + sound.at < end]
                    first, last = cut + said[0].at, cut + said[-1].at + 0.15
                    if words := written(said):
                        sure = statistics.fmean(sound.sure for sound in said)
                        piece = (first, last, words, sure, self._part(max(cut, first - 0.2), last + 0.1))
                        pieces.append(self._speaking.submit(self._say, *piece))
                    cut = end
            if over and (not sounds or cut >= length):
                break
            self._stopped.wait(max(0.02, LOOK - (self.now() - here)) if not over else 0.02)
        for piece in pieces:
            piece.cancel() if self._stopped.is_set() else piece.result()
        self.news.put({"kind": "end", **self._total(length)})

    def _part(self, start: float, end: float) -> np.ndarray:
        return self._sound[int(max(0, start) * RATE) : int(end * RATE)]

    @staticmethod
    def _end(sounds: list, cut: float, here: float, over: bool) -> float | None:
        """Where the piece ends, once that is known: in a pause, else between two phrases, else at the longest gap."""
        at = [cut + sound.at for sound in sounds]
        said = at[-1] - at[0]
        if here - at[-1] >= (PAUSE if said >= SHORTEST else EMPTY):
            return at[-1] + PAUSE / 2 + 0.05
        if turn := _turn([sound.sure for sound in sounds]):
            return (at[turn - 1] + at[turn]) / 2
        # The recogniser puts a space where a phrase begins. The last moments are still open to change.
        phrases = [i for i in range(1, len(at)) if sounds[i].text.startswith("▁") and here - at[i] >= SETTLED]
        enough = [i for i in phrases if at[i - 1] - at[0] >= PHRASE]
        if not enough and said >= LONGEST:
            late = [i for i in range(1, len(at)) if at[i] - at[0] >= LONGEST / 2]
            enough = [max(late, key=lambda i: at[i] - at[i - 1])]
        if enough:
            return (at[enough[0] - 1] + at[enough[0]]) / 2
        return here if over else None

    def _say(self, start: float, end: float, thai: str, sure: float, sound: np.ndarray) -> None:
        to = self.to
        row = {"kind": "piece", "start": round(start, 2), "end": round(end, 2), "spoken": None, "said": "", "text": ""}
        try:
            spoken = row["spoken"] = self._last = self._hearing.language(sound, sure, self._last) or self._last
            if spoken and spoken != to:
                row["said"] = thai if spoken == "th" else self._hearing.slowly(sound, spoken)
                row["heard"] = round(self.now() - end, 2)
                if row["said"]:
                    row["text"] = self._translate(row["said"], spoken, to, self._before)
                    self._before.append((row["said"], row["text"] or "-"))
        except Exception as error:  # a broadcast goes on when one piece fails
            row["failed"] = getattr(error, "code", type(error).__name__)
            print(f"piece at {start:.1f} s: {error}", file=sys.stderr)
        row["delay"] = round(self.now() - end, 2)
        if row["text"]:
            self._delays.append(row["delay"])
        self.news.put(row)

    def _total(self, length: float) -> dict:
        uses = self._translate.uses[self._first_use :]
        usd = sum(use["usd"] or 0 for use in uses)
        return {
            "delay": round(statistics.median(self._delays), 2) if self._delays else None,
            "worst": max(self._delays, default=None),
            "dong": round(usd * costs.money()["dong"]),
            "calls": len(uses),
            "seconds": round(length, 1),
        }


def _turn(sure: list[float]) -> int | None:
    """Where a speaker of Thai follows one of another language, or the other way round, without a pause between them."""
    for i in range(TURN, len(sure) - TURN + 1):
        before, after = statistics.fmean(sure[:i]), statistics.fmean(sure[i : i + 2 * TURN])
        if min(before, after) < FOREIGN and max(before, after) >= THAI + 0.1:
            return i
    return None


def create_app(translate: Translator | None = None) -> FastAPI:
    app = FastAPI(title="Live trial", docs_url=None, redoc_url=None, openapi_url=None)
    aside = Path(tempfile.mkdtemp(prefix="dub-live-"))
    hearing, translate = Hearing(), translate or Translator()
    videos = {"thu": HERE / "thu.mp4"}
    """The first one is made by hand from two of our own videos, and is not in the repository."""
    on_air: dict[str, Broadcast] = {}

    @app.middleware("http")
    async def only_here(request: Request, call_next):
        if request.url.hostname not in ("127.0.0.1", "localhost"):
            return JSONResponse({"code": "WRONG_HOST"}, 403)
        if request.method != "GET" and "x-dub" not in request.headers:
            return JSONResponse({"code": "WRONG_CALLER"}, 403)
        return await call_next(request)

    @app.exception_handler(DubError)
    async def explained(_: Request, error: DubError) -> JSONResponse:
        return JSONResponse({"code": error.code}, 400)

    @app.get("/")
    def page() -> FileResponse:
        return FileResponse(HERE / "page.html", headers={"Cache-Control": "no-cache"})

    @app.get("/video/{video}")
    def show(video: str) -> FileResponse:
        if video not in videos or not videos[video].is_file():
            raise DubError("NOT_FOUND")
        return FileResponse(videos[video])

    @app.post("/video")
    async def receive(request: Request) -> dict:
        video = f"v{len(videos)}"
        file = aside / f"{video}.mp4"
        with file.open("wb") as out:
            async for block in request.stream():
                await run_in_threadpool(out.write, block)
        if not (await run_in_threadpool(media.probe, file))["playable"]:
            copy = aside / f"{video}-shown.mp4"
            await run_in_threadpool(media.playable_copy, file, copy)
            file = copy
        videos[video] = file
        return {"id": video}

    @app.post("/start")
    def start(video: str, to: str) -> dict:
        if video not in videos or to not in LANGUAGES:
            raise DubError("NOT_FOUND")
        for other in on_air.values():
            other.stop()
        on_air.clear()
        sound = media.samples(videos[video], RATE)
        name = f"b{time.monotonic_ns()}"
        on_air[name] = Broadcast(sound, to, hearing, translate)
        return {"id": name}

    @app.post("/stop/{name}")
    def stop(name: str) -> dict:
        if name in on_air:
            on_air.pop(name).stop()
        return {"ok": True}

    @app.post("/to/{name}")
    def change(name: str, to: str) -> dict:
        if name not in on_air or to not in LANGUAGES:
            raise DubError("NOT_FOUND")
        on_air[name].to = to
        return {"ok": True}

    @app.get("/news/{name}")
    def news(name: str) -> StreamingResponse:
        if name not in on_air:
            raise DubError("NOT_FOUND")
        broadcast = on_air[name]

        def rows():
            while True:
                row = broadcast.news.get()
                yield f"data: {json.dumps(row, ensure_ascii=False)}\n\n"
                if row["kind"] == "end":
                    return

        return StreamingResponse(rows(), media_type="text/event-stream", headers={"Cache-Control": "no-store"})

    return app


def main() -> None:
    for stream in (sys.stdout, sys.stderr):  # a Windows console may not know the letters of these languages
        stream.reconfigure(encoding="utf-8", errors="replace")
    wanted = [*models.parts_of(FOLDER), *models.parts_of(models.TONGUE)]
    if models.missing(wanted):
        print("Đang tải phần nghe, chỉ một lần...")
        models.fetch(wanted, lambda *_: None)
    app = create_app()
    print(f"Mở http://127.0.0.1:{PORT} để xem, bấm Ctrl+C để tắt.", flush=True)
    if "--quiet" not in sys.argv:
        threading.Timer(1, webbrowser.open, [f"http://127.0.0.1:{PORT}"]).start()
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")


if __name__ == "__main__":
    main()
