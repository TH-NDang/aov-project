"""Stream addresses of a YouTube video through yt-dlp, with a private copy of one of the cookie files (paths.COOKIES).

The cookie files are never printed or copied anywhere but a temporary folder that is emptied after each call; yt-dlp
rewrites its cookie file, so it only ever sees the copy. YouTube renews a signed-in session's cookies as they are used,
and the old ones soon stop working: with YOUTUBE_COOKIES_KEEP set (the VPS, whose cookie file is a private copy), the
renewed jar is written back over the file after each successful call, one call at a time across processes. Answers are
cached for a few hours, as stream addresses expire.
"""

from __future__ import annotations

import glob
import json
import os
import shutil
import subprocess
import tempfile
import sys
import time

import paths

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(paths.CACHE, "info")
PYTHON = sys.executable
# The JavaScript runtime yt-dlp solves YouTube challenges with: node on the laptop, deno in the VPS image.
JS_RUNTIME = os.environ.get("YTDLP_JS_RUNTIME", "node")
COOKIES = paths.COOKIES
KEEP = bool(os.environ.get("YOUTUBE_COOKIES_KEEP"))
FRESH = 4 * 3600
_turn = [0]


class Refused(RuntimeError):
    """YouTube refused to describe the video: stop the run and let a person look."""


def signed_in(jar: str) -> bool:
    """Whether a cookie file holds a signed-in session. YouTube takes LOGIN_INFO out of the jar when it ends one."""
    names = set()
    with open(jar, encoding="utf-8", errors="replace") as handle:
        for line in handle:
            parts = line.removeprefix("#HttpOnly_").rstrip("\n").split("\t")
            if len(parts) == 7 and parts[0].endswith("youtube.com"):
                names.add(parts[5])
    return "LOGIN_INFO" in names and bool(names & {"SAPISID", "__Secure-1PAPISID", "__Secure-3PAPISID"})


def info(video_id: str, fresh: int = FRESH) -> dict:
    os.makedirs(CACHE, exist_ok=True)
    file = os.path.join(CACHE, f"{video_id}.json")
    if os.path.exists(file) and time.time() - os.path.getmtime(file) < fresh:
        return json.load(open(file, encoding="utf-8"))
    jar_dir = tempfile.mkdtemp(prefix="aov-yt-")
    lock = None
    try:
        args = [PYTHON, "-m", "yt_dlp", "--no-warnings", "--js-runtimes", JS_RUNTIME, "-J", "--no-playlist"]
        source = None
        if COOKIES:
            source = COOKIES[_turn[0] % len(COOKIES)]
            _turn[0] += 1
            if KEEP:
                import fcntl
                lock = open(source + ".lock", "w")
                fcntl.flock(lock, fcntl.LOCK_EX)
            jar = os.path.join(jar_dir, "jar.txt")
            shutil.copyfile(source, jar)
            args += ["--cookies", jar]
        result = subprocess.run(args + [f"https://www.youtube.com/watch?v={video_id}"], capture_output=True,
                                timeout=300, encoding="utf-8", errors="replace")
        if source and not signed_in(jar):
            # As a guest the next addresses would be refused one after another, and the jar kept would stay signed out.
            raise Refused("the cookie is signed out: export it again")
        if KEEP and source and result.returncode == 0 and os.path.getsize(jar) > 0:
            shutil.copyfile(jar, source + ".new")
            os.chmod(source + ".new", 0o600)
            os.replace(source + ".new", source)
    finally:
        shutil.rmtree(jar_dir, ignore_errors=True)
        if lock is not None:
            lock.close()
    if result.returncode != 0 or not result.stdout.strip():
        line = next((x for x in result.stderr.splitlines() if "ERROR" in x), result.stderr.strip()[-300:])
        raise Refused(line.split("http")[0][:300])
    data = json.loads(result.stdout)
    with open(file, "w", encoding="utf-8") as handle:
        json.dump(data, handle)
    return data


def video_format(data: dict, height: int = 1080) -> dict:
    """The H.264 DASH video stream of the given height, else the closest lower one."""
    best = None
    for f in data["formats"]:
        if f.get("vcodec", "").startswith("avc1") and f.get("protocol") == "https" and f.get("height") \
                and f.get("acodec") == "none" and f["height"] <= height:
            fps, best_fps = f.get("fps") or 0, (best or {}).get("fps") or 0
            if best is None or f["height"] > best["height"] or (f["height"] == best["height"] and fps < best_fps):
                best = f
    if best is None:
        raise RuntimeError("no H.264 DASH stream")
    return best
