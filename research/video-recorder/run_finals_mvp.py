"""Finds who the broadcast of a final names its best player (FMVP, finals_mvp.py) and writes a reading to
out/finals_mvp/<gameId>.json, with the frames that tell it beside it to be checked by eye.

The award is handed out after the last game, some minutes to an hour later. Small key frames from the end of that game
on are looked at for the award's words or a player's name; the seconds around such a frame are then read closely, until
the award and its player are sure. Nothing is written to the tournament: the reading names a player to be confirmed.

Usage: python run_finals_mvp.py <video> [--game=id] [--until=3000] [--again]

Without --game the last timed game of the video is taken as the last one of the final.
"""

from __future__ import annotations

import json
import os
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import dash  # noqa: E402
import finals_look  # noqa: E402
import finals_mvp  # noqa: E402
import games  # noqa: E402
import paths  # noqa: E402
import run_build  # noqa: E402
import run_unread  # noqa: E402
import ytsource  # noqa: E402

OUT = os.path.join(paths.OUT, "finals_mvp")
# Seconds between the key frames of the first look (a caption stands for some seconds only), and how long after the end
# of the game it goes on.
STEP, UNTIL = 5, 3000
SOURCE = (1280, 720)
BATCH = 8

log = run_build.log


def frames_of(source: dash.DashSource, seconds: list[float], size: tuple[int, int]):
    last = None
    for k in range(0, len(seconds), BATCH):
        for t, frame in source.keyframes([float(s) for s in seconds[k:k + BATCH]], *size):
            if t != last:
                last = t
                yield t, frame


def last_game(video: str, wanted: str | None) -> dict | None:
    timed = [g for g in games.in_video(video) if g["content"].get("sourceTimestampSeconds") is not None
             and g["content"].get("durationSeconds") and (not wanted or g["id"] == wanted)]
    return max(timed, key=lambda g: games.video_span(g["content"])[1], default=None)


def run(video: str, wanted: str | None, until: int, again: bool) -> dict | None:
    game = last_game(video, wanted)
    if not game:
        log(video, "no timed game")
        return None
    path = os.path.join(OUT, f"{game['id']}.json")
    if os.path.exists(path) and not again:
        return None
    began, content = time.perf_counter(), game["content"]
    teams = run_unread.people_by_side(content, games.roster(game["id"]))
    people = finals_mvp.told([p for side in teams.values() for p in side], game.get("tournament") or "")
    _, end = games.video_span(content)
    data = ytsource.info(video)
    fmt = ytsource.video_format(data, SOURCE[1])
    source = dash.DashSource(fmt["url"], {"User-Agent": fmt.get("http_headers", {}).get("User-Agent", "Mozilla/5.0")},
                             refresh=lambda: ytsource.video_format(ytsource.info(video, fresh=0), SOURCE[1])["url"])
    source.open()
    upto = min(end + until, float(data.get("duration") or 0) - 4)
    look = finals_look.Look(run_unread.TextReader(threads=2), people,
                            lambda start, stop: source.stretch(start, min(stop, upto), finals_look.CLOSE, *SOURCE),
                            os.path.join(OUT, "frames", game["id"]))
    for t, frame in frames_of(source, list(np.arange(end, upto, STEP)), SOURCE):
        if look.add(t, frame):
            break
    found = look.found or {"playerId": None, "sure": False, "awardAt": []}
    names = {p["id"]: p["name"] for p in people}
    result = {"gameId": game["id"], "tournament": game.get("tournament"), "video": video, "end": end,
              "lookedUntil": round(upto), **found, "player": names.get(found["playerId"]), "bytes": source.bytes,
              "seconds": round(time.perf_counter() - began),
              "read": {f"{t:.0f}": [line.text for line in lines] for t, lines in sorted(look.read.items())}}
    os.makedirs(OUT, exist_ok=True)
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(result, handle, ensure_ascii=False, indent=1)
    log(video, game["id"][:8], result["player"] or "nobody named", "sure" if result["sure"] else "to be checked",
        f"award at {[round(t) for t in result['awardAt']][:6]}", f"votes {result.get('votes')}",
        f"{source.bytes / 1e6:.0f} MB {result['seconds']}s")
    return result


def main():
    run(sys.argv[1].strip(), run_build.opt("game"), int(run_build.opt("until", UNTIL)), "--again" in sys.argv)


if __name__ == "__main__":
    main()
