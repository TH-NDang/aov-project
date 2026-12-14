"""Reads the games of the running tournaments that no reading has started yet, one video after another, then builds
the fills (patches.py). GitHub Actions runs it (.github/workflows/running-tournaments.yml) on the games exchange.py
fetched (RECORDER_GAMES); it only reads, and writes nothing to a game.

Usage: python run_running.py [--limit=6] [--rest=60] [--budget=240]
  --limit   videos read at most in one run
  --rest    seconds of rest between two videos, to go gently with YouTube
  --budget  minutes after which no new video is started; the others wait for the next run

A video still live, or still being processed after its live, waits for a later run. A refusal by YouTube stops the run
and the exit code is 2; out/summary.json says what was read and why it stopped. With GITHUB_STEP_SUMMARY set, the same
counts are written there as a table (no video data, no cookie).
"""

from __future__ import annotations

import datetime
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import games  # noqa: E402
import paths  # noqa: E402

UNREAD = os.path.join(paths.OUT, "unread")
SUMMARY = os.path.join(paths.OUT, "summary.json")
# live_status values of yt-dlp for a video whose whole recording cannot be read yet.
NOT_YET = {"is_live", "is_upcoming", "post_live"}


def opt(name: str, default):
    hit = next((a for a in sys.argv[1:] if a.startswith(f"--{name}=")), None)
    if not hit:
        return default
    value = float(hit.split("=", 1)[1])
    return int(value) if isinstance(default, int) else value


def read_ok(game_id: str) -> bool:
    """Whether a run before read the game without error (the rule of run_unread.read_before)."""
    path = os.path.join(UNREAD, f"{game_id}.json")
    try:
        with open(path, encoding="utf-8") as handle:
            return json.load(handle).get("status") == "OK"
    except (OSError, ValueError):
        return False


def pending(rows: list[dict], done=read_ok) -> list[tuple[str, list[dict]]]:
    """(video id, its games) for the games that have a video but no start in it yet and were not read before, the
    video of the earliest game first."""
    videos: dict[str, list[dict]] = {}
    for g in rows:
        content = g.get("content") or {}
        video = games.video_id(content.get("sourceUrl"))
        if video and content.get("sourceTimestampSeconds") is None and not done(g["id"]):
            videos.setdefault(video, []).append(g)
    return sorted(videos.items(), key=lambda kv: (min(float(g.get("scheduledAt") or 0) for g in kv[1]), kv[0]))


def outcome(rows: list[dict]) -> dict:
    """How many of the games a reading of their video left read, failed or not found."""
    count = {"ok": 0, "errors": 0, "notFound": 0}
    for g in rows:
        try:
            with open(os.path.join(UNREAD, f"{g['id']}.json"), encoding="utf-8") as handle:
                status = json.load(handle).get("status")
        except (OSError, ValueError):
            status = None
        count["ok" if status == "OK" else "errors" if status else "notFound"] += 1
    return count


def table(summary: dict) -> str:
    """The run as Markdown for the job's summary page."""
    lines = ["### Running tournaments", ""]
    for name, n in summary["tournaments"].items():
        lines.append(f"- {name}: {n['games']} games, {n['waiting']} waiting for a reading")
    if not summary["tournaments"]:
        lines.append("- No running tournament was sent.")
    lines += ["", "| Video | Games | Result |", "|---|---|---|"]
    for v in summary["videos"]:
        result = v["status"] if v["status"] != "read" else (
            f"{v['ok']} read, {v['errors']} failed, {v['notFound']} not found in the video")
        lines.append(f"| {v['video']} | {v['games']} | {result} |")
    lines += ["", f"Games with fills: {summary['fills']}."]
    if summary.get("left"):
        lines.append(f"Videos left for the next run: {summary['left']}.")
    if summary.get("stopped"):
        lines.append(f"Stopped: {summary['stopped']}")
    return "\n".join(lines) + "\n"


def main() -> int:
    import dash
    import patches
    import run_unread
    import ytsource

    if not games.GAMES_FILE:
        raise SystemExit("RECORDER_GAMES is not set: fetch the games first (exchange.py fetch).")
    limit, rest, budget = opt("limit", 6), opt("rest", 60.0), opt("budget", 240.0)
    began = time.time()
    os.makedirs(paths.OUT, exist_ok=True)
    rows = games._from_file()
    todo = pending(rows)
    tournaments: dict[str, dict] = {}
    waiting = {g["id"] for _, gs in todo for g in gs}
    for g in rows:
        t = tournaments.setdefault(g.get("tournament") or "", {"games": 0, "waiting": 0})
        t["games"] += 1
        t["waiting"] += g["id"] in waiting
    summary = {"started": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
               "tournaments": tournaments, "videos": [], "stopped": None}
    run_unread.log(f"{len(rows)} games sent, {len(waiting)} to read in {len(todo)} videos")
    read = 0
    for n, (video, gs) in enumerate(todo):
        if read >= limit or time.time() - began > budget * 60:
            summary["left"] = len(todo) - n
            break
        try:
            status = ytsource.info(video).get("live_status")
            if status in NOT_YET:
                summary["videos"].append({"video": video, "games": len(gs), "status": status})
                continue
            if read:
                time.sleep(rest)
            read += 1
            run_unread.run_video(video)
            summary["videos"].append({"video": video, "games": len(gs), "status": "read", **outcome(gs)})
        except (ytsource.Refused, dash.Blocked) as error:
            summary["stopped"] = f"YouTube refused {video}: {error}"[:300]
            summary["videos"].append({"video": video, "games": len(gs), "status": "refused"})
            break
        except Exception as error:  # one video failing must not stop the others
            summary["videos"].append({"video": video, "games": len(gs), "status": f"error: {repr(error)[:200]}"})
    summary["fills"] = 0
    # The fills of every reading kept so far, not only this run's: the server skips the games it already wrote.
    if rows:
        patches.main()
        with open(os.path.join(paths.OUT, "patches.jsonl"), encoding="utf-8") as handle:
            summary["fills"] = sum(1 for line in handle if line.strip())
    summary["finished"] = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")
    with open(SUMMARY, "w", encoding="utf-8") as handle:
        json.dump(summary, handle, ensure_ascii=False, indent=1)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as handle:
            handle.write(table(summary))
    print(table(summary))
    return 2 if summary["stopped"] else 0


if __name__ == "__main__":
    sys.exit(main())
