"""`dub` opens the screen in the browser; `dub video.mp4 --to en th` does the whole work without one."""

import argparse
import shutil
import subprocess
import sys
import threading
import time
import webbrowser
from pathlib import Path

from .config import LANGUAGES, DubError, home, password, read_env_files, tool
from .voice import ENGINES

FRONTEND = Path(__file__).resolve().parents[2] / "frontend"
WEB = Path(__file__).parent / "web"


def main() -> None:
    ask = argparse.ArgumentParser(prog="uv run -m dub", description=__doc__)
    ask.add_argument("video", nargs="?", type=Path, help="dub this file right here instead of opening the screen")
    ask.add_argument("--to", nargs="+", choices=list(LANGUAGES), default=["en"], help="languages to dub into")
    ask.add_argument(
        "--voice",
        choices=list(ENGINES),
        default="clone",
        help="follow the narrator, follow them roughly with a small voice (English only), or a voice of its own",
    )
    ask.add_argument("--consent", action="store_true", help="the narrator agreed to a voice that follows theirs")
    ask.add_argument("--host", default="127.0.0.1")
    ask.add_argument("--port", type=int, default=8790)
    ask.add_argument("--no-open", action="store_true", help="do not open the browser")
    asked = ask.parse_args()
    read_env_files()
    try:
        for name in ("ffmpeg", "ffprobe"):
            tool(name)
        if asked.video:
            if ENGINES[asked.voice].follows and not asked.consent:
                sys.exit(
                    "Add --consent once the narrator has agreed to a voice that follows theirs, or use --voice light."
                )
            dub_file(asked.video, asked.to, asked.voice)
        else:
            serve(asked.host, asked.port, not asked.no_open)
    except DubError as error:
        sys.exit(f"{error.code}: {error.detail}")


def serve(host: str, port: int, show: bool) -> None:
    import uvicorn

    from .app import THIS_MACHINE, create_app

    local = host in THIS_MACHINE
    if not local and not password():
        sys.exit("Set DUB_PASSWORD before opening this to other machines.")
    build_screen()
    address = f"http://{host}:{port}"
    print(f"Dubbing is at {address} (files in {home()}, Ctrl+C stops it)", flush=True)
    if show and local:
        threading.Timer(1.2, webbrowser.open, [address]).start()
    uvicorn.run(create_app(local_only=local), host=host, port=port, log_level="warning", timeout_graceful_shutdown=2)


def build_screen() -> None:
    """The screen is built once from the frontend workspace; a packed copy of the program brings it along."""
    if (WEB / "index.html").exists():
        return
    pnpm = shutil.which("pnpm")
    if not pnpm or not (FRONTEND / "package.json").exists():
        sys.exit("The screen is not built yet: run `pnpm --filter @aov/dubbing build` in frontend/.")
    print("Building the screen, once…", flush=True)
    subprocess.run([pnpm, "install", "--frozen-lockfile"], cwd=FRONTEND, check=True)
    subprocess.run([pnpm, "--filter", "@aov/dubbing", "build"], cwd=FRONTEND, check=True)


def dub_file(video: Path, languages: list[str], engine: str) -> None:
    from .jobs import Job, Jobs
    from .store import Store

    if not video.is_file():
        sys.exit(f"No such file: {video}")
    store = Store()
    jobs = Jobs(store)
    project = store.create(video.stem, f"source{video.suffix.lower()}", languages, engine, True)["id"]
    folder = store.folder(project)
    shutil.copyfile(video, folder / f"source{video.suffix.lower()}")

    def do(job: Job) -> None:
        jobs.add(job)
        while not job.over:
            share = f" {job.done / job.total:.0%}" if job.total else ""
            print(f"\r{job.lang:2} {job.stage or 'waiting'}{share}".ljust(40), end="", flush=True)
            time.sleep(0.3)
        if job.state != "done":
            raise DubError(job.code or "STOPPED", job.detail)

    try:
        do(Job("prepare", project))
        every = [line["id"] for line in store.get(project)["lines"]]
        for lang in languages:
            do(Job("translate", project, lang, every))
            do(Job("speak", project, lang, every, engine))
            do(Job("export", project, lang, files=["video", "sound", "subtitles"]))
            for made in store.get(project)["exports"][lang]["files"]:
                target = video.with_name(f"{video.stem}.{made['name']}")
                shutil.copyfile(folder / "exports" / made["name"], target)
                print(f"\r{target}".ljust(40), flush=True)
    finally:
        jobs.close()


if __name__ == "__main__":
    main()
