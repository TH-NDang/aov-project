"""Reads the build paths of every timed game of the given tournaments, one video after another.

Usage: python run_many.py "<tournament name>" ["<tournament name>" ...] [--force] [--rest=20] [--limit=N]
Stops at the first refusal by YouTube and writes out/STOPPED.txt with the reason; rerunning skips games already read.
"""

from __future__ import annotations

import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import dash  # noqa: E402
import games  # noqa: E402
import run_build  # noqa: E402
import ytsource  # noqa: E402

OUT = run_build.OUT


def done(game_id: str) -> bool:
    file = os.path.join(OUT, f"{game_id}.json")
    if not os.path.exists(file):
        return False
    result = json.load(open(file, encoding="utf-8"))
    if result.get("status") == "NO_PANEL":
        return True
    # Results read before the strips were kept are read again.
    return result.get("status") == "OK" and isinstance((result.get("strips") or [None])[0], dict)


def main():
    names = [a for a in sys.argv[1:] if not a.startswith("--")]
    force = "--force" in sys.argv
    rest = float(run_build.opt("rest", 20))
    limit = int(run_build.opt("limit", 10 ** 9))
    found = games.timed_by_tournament(names)
    videos: dict[str, list[dict]] = {}
    for g in found:
        vid = games.video_id(g["content"].get("sourceUrl"))
        if vid and (force or not done(g["id"])):
            videos.setdefault(vid, []).append(g)
    run_build.log(f"{len(found)} timed games, {sum(len(v) for v in videos.values())} to read in {len(videos)} videos")
    kits = {}
    for n, (vid, todo) in enumerate(sorted(videos.items())):
        if n >= limit:
            break
        c = todo[0]["content"]
        key = (c.get("region") or "VN", c.get("locale") or "vi-VN")
        if key not in kits:
            kits[key] = run_build.Kit(*key)
        kit = kits[key]
        try:
            run_build.run_video(vid, todo, kit)
        except (ytsource.Refused, dash.Blocked) as error:
            with open(os.path.join(OUT, "..", "STOPPED.txt"), "w", encoding="utf-8") as handle:
                handle.write(f"{time.strftime('%Y-%m-%d %H:%M:%S')} {vid} {error!r}\n")
            run_build.log("stopped:", vid, repr(error)[:200])
            return
        except Exception as error:  # a broken video must not stop the run
            run_build.log("video failed:", vid, repr(error)[:300])
        time.sleep(rest)
    run_build.log("finished")


if __name__ == "__main__":
    main()
