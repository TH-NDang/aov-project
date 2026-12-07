"""Reads the observer panel (who played each hero, with its spell and main emblem) of every timed game of the given
tournaments, one video after another: games whose start and length in the video are known, recorded by hand or by an
earlier run. Games read by run_unread.py read the panel there.

Usage: python run_panel.py "<tournament name>" ["<tournament name>" ...] [--rest=20] [--limit=N]
Writes out/panel/<gameId>.json per game; rerunning skips games read before. Stops at the first refusal by YouTube.
"""

from __future__ import annotations

import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import paths  # noqa: E402,F401  (puts the image reader on the path)

import dash  # noqa: E402
import games  # noqa: E402
import run_build  # noqa: E402
import run_unread  # noqa: E402
import ytsource  # noqa: E402

OUT = os.path.join(paths.OUT, "panel")
log = run_build.log


def found_of(content: dict) -> dict:
    """The game as run_unread finds it in a video, from what its record already knows."""
    return {"start": content["sourceTimestampSeconds"], "lastClock": content["durationSeconds"],
            "pauses": (content.get("timeline") or {}).get("pauses") or []}


def done(game_id: str) -> bool:
    path = os.path.join(OUT, f"{game_id}.json")
    if not os.path.exists(path):
        return False
    with open(path, encoding="utf-8") as handle:
        return json.load(handle).get("status") == "OK"


def run_video(video: str, todo: list[dict], dk: run_unread.DraftKit) -> None:
    data = ytsource.info(video)
    fmt = ytsource.video_format(data)
    source = dash.DashSource(fmt["url"], {"User-Agent": fmt.get("http_headers", {}).get("User-Agent", "Mozilla/5.0")},
                             refresh=lambda: ytsource.video_format(ytsource.info(video, fresh=0))["url"]).open()
    for game in todo:
        began, before = time.perf_counter(), source.bytes
        result = {"gameId": game["id"], "version": game["version"], "tournament": game.get("tournament"),
                  "video": video}
        try:
            result["panel"] = run_unread.read_panel(dk, source, game, found_of(game["content"]))
            result["status"] = "OK"
        except dash.Blocked:
            raise
        except Exception as error:  # one game failing must not stop the video
            result["status"] = "ERROR"
            result["error"] = repr(error)[:400]
        result["bytes"] = source.bytes - before
        result["seconds"] = round(time.perf_counter() - began, 1)
        with open(os.path.join(OUT, f"{game['id']}.json"), "w", encoding="utf-8") as handle:
            json.dump(result, handle, ensure_ascii=False, indent=1)
        panel = result.get("panel") or {}
        log(video, game["content"].get("number"), game["id"][:8], result["status"],
            f"players {len(panel.get('players') or [])}, spells {len(panel.get('spells') or [])}, "
            f"emblems {len(panel.get('emblems') or [])}", f"{result['bytes'] / 1e6:.1f} MB {result['seconds']}s",
            result.get("error", ""))


def main():
    names = [a for a in sys.argv[1:] if not a.startswith("--")]
    rest = float(run_build.opt("rest", 20))
    limit = int(run_build.opt("limit", 10 ** 9))
    os.makedirs(OUT, exist_ok=True)
    videos: dict[str, list[dict]] = {}
    for g in games.timed_by_tournament(names):
        vid = games.video_id(g["content"].get("sourceUrl"))
        if vid and not done(g["id"]):
            videos.setdefault(vid, []).append(g["id"])
    log(f"{sum(len(v) for v in videos.values())} timed games to read in {len(videos)} videos")
    dks = {}
    for n, (vid, ids) in enumerate(sorted(videos.items())):
        if n >= limit:
            break
        # The video's games as run_unread sees them, with their tournament's year.
        todo = [g for g in games.in_video(vid) if g["id"] in ids and run_unread.reads_panel(g)]
        if not todo:
            continue
        c = todo[0]["content"]
        key = (c.get("region") or "VN", c.get("locale") or "vi-VN")
        if key not in dks:
            dks[key] = run_unread.DraftKit(run_build.Kit(*key))
        try:
            run_video(vid, todo, dks[key])
        except (ytsource.Refused, dash.Blocked) as error:
            with open(os.path.join(paths.OUT, "STOPPED.txt"), "w", encoding="utf-8") as handle:
                handle.write(f"{vid}: {error!r}\n")
            log(vid, "stopped:", repr(error)[:200])
            return
        time.sleep(rest)


if __name__ == "__main__":
    main()
