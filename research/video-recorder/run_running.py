"""Reads the games of the running tournaments that no reading has started yet, one video after another, then builds
the fills (patches.py). GitHub Actions runs it (.github/workflows/running-tournaments.yml) on the games exchange.py
fetched (RECORDER_GAMES); it only reads, and writes nothing to a game.

Usage:
  python run_running.py [--limit=6] [--rest=60] [--budget=240]
      reads every waiting video, then builds the fills: one machine, one YouTube account
  python run_running.py plan --accounts=1,2,3 [--output=F]
      shares the waiting videos between the accounts, the earliest video to the first account, the next to the second,
      and so on; writes the jobs to F (GITHUB_OUTPUT) as matrix={"include": [{"account": 1, "videos": "id,id"}]}
      and jobs=<count>, leaving out accounts that get no video
  python run_running.py read --account=N --videos=ID,ID [--limit=6] [--rest=60] [--budget=240]
      reads those videos that still wait, with the cookies the job of account N was given; out/summary-N.json
  python run_running.py fills
      builds the fills from every reading kept, and puts the summaries of this run's accounts together

  --limit   videos read at most in one run (by each account)
  --rest    seconds of rest between two videos, to go gently with YouTube
  --budget  minutes after which no new video is started; the others wait for the next run

A video still live, or still being processed after its live, waits for a later run. A refusal by YouTube stops the
reading of that account and the exit code is 2; out/summary.json says what was read and why it stopped. With
GITHUB_STEP_SUMMARY set, the same counts are written there as a table (no video data, no cookie).
"""

from __future__ import annotations

import datetime
import glob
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
# The readers on the server and the laptop work through the games before 2026 (ADR-059); this reading keeps to the
# games from this year on, so that the two never hold the same game or video.
FROM_YEAR = 2026
# The run the summaries belong to: the jobs of one GitHub Actions run share it.
RUN = os.environ.get("GITHUB_RUN_ID")


def opt(name: str, default):
    hit = next((a for a in sys.argv[1:] if a.startswith(f"--{name}=")), None)
    if not hit:
        return default
    value = hit.split("=", 1)[1]
    if isinstance(default, str):
        return value
    return int(float(value)) if isinstance(default, int) else float(value)


def _now() -> str:
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")


def read_ok(game_id: str) -> bool:
    """Whether a run before read the game without error (the rule of run_unread.read_before)."""
    path = os.path.join(UNREAD, f"{game_id}.json")
    try:
        with open(path, encoding="utf-8") as handle:
            return json.load(handle).get("status") == "OK"
    except (OSError, ValueError):
        return False


def pending(rows: list[dict], done=read_ok) -> list[tuple[str, list[dict]]]:
    """(video id, its games) for the games from FROM_YEAR on that have a video but no start in it yet and were not read
    before, the video of the earliest game first."""
    videos: dict[str, list[dict]] = {}
    for g in rows:
        content = g.get("content") or {}
        video = games.video_id(content.get("sourceUrl"))
        if (video and (g.get("year") or 0) >= FROM_YEAR and content.get("sourceTimestampSeconds") is None
                and not done(g["id"])):
            videos.setdefault(video, []).append(g)
    return sorted(videos.items(), key=lambda kv: (min(float(g.get("scheduledAt") or 0) for g in kv[1]), kv[0]))


def share(todo: list[tuple[str, list[dict]]], accounts: list[int]) -> list[dict]:
    """The videos in turn to each account, so that every account starts with one of the earliest; an account that gets
    no video gets no job."""
    jobs = [{"account": a, "videos": []} for a in accounts]
    for n, (video, _) in enumerate(todo):
        jobs[n % len(jobs)]["videos"].append(video)
    return [{"account": j["account"], "videos": ",".join(j["videos"])} for j in jobs if j["videos"]]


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


def tournaments(rows: list[dict], todo: list[tuple[str, list[dict]]]) -> dict[str, dict]:
    waiting = {g["id"] for _, gs in todo for g in gs}
    out: dict[str, dict] = {}
    for g in rows:
        t = out.setdefault(g.get("tournament") or "", {"games": 0, "waiting": 0})
        t["games"] += 1
        t["waiting"] += g["id"] in waiting
    return out


def table(summary: dict) -> str:
    """The run, or one account's part of it, as Markdown for the job's summary page."""
    if "tournaments" in summary:
        lines = ["### Running tournaments", ""]
        for name, n in summary["tournaments"].items():
            lines.append(f"- {name}: {n['games']} games, {n['waiting']} waiting for a reading")
        if not summary["tournaments"]:
            lines.append("- No running tournament was sent.")
    else:
        lines = [f"### Account {summary.get('account')}"]
    lines += ["", "| Video | Games | Result |", "|---|---|---|"]
    for v in summary["videos"]:
        result = v["status"] if v["status"] != "read" else (
            f"{v['ok']} read, {v['errors']} failed, {v['notFound']} not found in the video")
        who = f" (account {v['account']})" if "tournaments" in summary and v.get("account") else ""
        lines.append(f"| {v['video']} | {v['games']} | {result}{who} |")
    lines.append("")
    if "fills" in summary:
        lines.append(f"Games with fills: {summary['fills']}.")
    if summary.get("left"):
        lines.append(f"Videos left for the next run: {summary['left']}.")
    if summary.get("stopped"):
        lines.append(f"Stopped: {summary['stopped']}")
    return "\n".join(lines) + "\n"


def _report(summary: dict, path: str) -> None:
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(summary, handle, ensure_ascii=False, indent=1)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as handle:
            handle.write(table(summary))
    print(table(summary))


def _rows() -> list[dict]:
    if not games.GAMES_FILE:
        raise SystemExit("RECORDER_GAMES is not set: fetch the games first (exchange.py fetch).")
    return games._from_file()


def plan(rows: list[dict], accounts: list[int], output: str | None) -> list[dict]:
    todo = pending(rows)
    jobs = share(todo, accounts) if accounts else []
    lines = f"matrix={json.dumps({'include': jobs}, separators=(',', ':'))}\njobs={len(jobs)}\n"
    if output:
        with open(output, "a", encoding="utf-8") as handle:
            handle.write(lines)
    else:
        print(lines, end="")
    print(f"{len(todo)} videos wait for a reading; accounts with a share: "
          f"{', '.join(str(j['account']) for j in jobs) or 'none'}", file=sys.stderr)
    return jobs


def read(rows: list[dict], account: str, only: set[str] | None, limit: int, rest: float, budget: float) -> dict:
    """Reads the waiting videos (those of `only` when given) one after another; out/summary-<account>.json."""
    import dash
    import run_unread
    import ytsource

    began = time.time()
    os.makedirs(paths.OUT, exist_ok=True)
    todo = [(v, gs) for v, gs in pending(rows) if only is None or v in only]
    summary = {"account": account, "run": RUN, "started": _now(), "videos": [], "stopped": None}
    run_unread.log(f"account {account}: {sum(len(gs) for _, gs in todo)} games to read in {len(todo)} videos")
    done = 0
    for n, (video, gs) in enumerate(todo):
        if done >= limit or time.time() - began > budget * 60:
            summary["left"] = len(todo) - n
            break
        entry = {"video": video, "games": len(gs), "account": account}
        try:
            status = ytsource.info(video).get("live_status")
            if status in NOT_YET:
                summary["videos"].append({**entry, "status": status})
                continue
            if done:
                time.sleep(rest)
            done += 1
            run_unread.run_video(video)
            summary["videos"].append({**entry, "status": "read", **outcome(gs)})
        except (ytsource.Refused, dash.Blocked) as error:
            summary["stopped"] = f"YouTube refused {video} (account {account}): {error}"[:300]
            summary["videos"].append({**entry, "status": "refused"})
            summary["left"] = len(todo) - n - 1
            break
        except Exception as error:  # one video failing must not stop the others
            summary["videos"].append({**entry, "status": f"error: {repr(error)[:200]}"})
    summary["finished"] = _now()
    _report(summary, os.path.join(paths.OUT, f"summary-{account}.json"))
    return summary


def kept_summaries() -> list[dict]:
    """The summaries of this run's accounts (all those found when no run is named)."""
    out = []
    for path in sorted(glob.glob(os.path.join(paths.OUT, "summary-*.json"))):
        try:
            with open(path, encoding="utf-8") as handle:
                s = json.load(handle)
        except (OSError, ValueError):
            continue
        if RUN is None or s.get("run") == RUN:
            out.append(s)
    return out


def fills(rows: list[dict], parts: list[dict]) -> dict:
    """The fills of every reading kept so far, not only this run's (the server skips the games it already wrote), and
    the accounts' summaries put together in out/summary.json."""
    import patches

    os.makedirs(paths.OUT, exist_ok=True)
    summary = {"run": RUN, "started": min((p["started"] for p in parts), default=_now()),
               "tournaments": tournaments(rows, pending(rows)), "accounts": [p.get("account") for p in parts],
               "videos": [v for p in parts for v in p["videos"]], "left": sum(p.get("left") or 0 for p in parts),
               "stopped": "; ".join(p["stopped"] for p in parts if p.get("stopped")) or None, "fills": 0}
    if rows:
        patches.main()
        with open(os.path.join(paths.OUT, "patches.jsonl"), encoding="utf-8") as handle:
            summary["fills"] = sum(1 for line in handle if line.strip())
    summary["finished"] = _now()
    _report(summary, SUMMARY)
    return summary


def main(argv: list[str]) -> int:
    command = argv[0] if argv and not argv[0].startswith("--") else None
    limit, rest, budget = opt("limit", 6), opt("rest", 60.0), opt("budget", 240.0)
    rows = _rows()
    if command == "plan":
        accounts = [int(a) for a in opt("accounts", "").split(",") if a.strip()]
        plan(rows, accounts, opt("output", "") or None)
        return 0
    if command == "read":
        account = opt("account", "")
        if not account:
            raise SystemExit("read needs --account=N")
        only = {v for v in opt("videos", "").split(",") if v}
        part = read(rows, account, only, limit, rest, budget)
        return 2 if part["stopped"] else 0
    if command == "fills":
        fills(rows, kept_summaries())
        return 0
    if command is not None:
        raise SystemExit(__doc__)
    part = read(rows, "local", None, limit, rest, budget)
    fills(rows, [part])
    return 2 if part["stopped"] else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
