"""Reads the arcana bands (arcana_band.py) of the games of one video: the key frames from the start of each game until
the bands of both teams have passed. Keeps the frames that show a band, and writes a reading a game to out/band.

Usage: python run_band.py <video> [--games=id,id] [--again]
       python run_band.py --kept [--games=id,id]   reads the kept frames again, without fetching

A game read before is passed over, unless --again.
"""

from __future__ import annotations

import glob
import json
import os
import sys
import time

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import arcana_band  # noqa: E402
import catalog  # noqa: E402
import dash  # noqa: E402
import games  # noqa: E402
import observer_panel  # noqa: E402
import paths  # noqa: E402
import run_build  # noqa: E402
import run_unread  # noqa: E402
import ytsource  # noqa: E402

OUT = os.path.join(paths.OUT, "band")
FRAMES = os.path.join(OUT, "frames")
# Seconds after a game's start the bands are looked for, a key frame every STEP seconds (key frames stand five or six
# seconds apart). Once both teams' bands were seen, AFTER frames without one end the look.
FROM, UNTIL, STEP, AFTER = 0, 150, 3, 3
# Seconds between two games, to go easy on YouTube.
PAUSE = 5

log = run_build.log


class Kit:
    """What reading the bands needs, built once."""

    def __init__(self, region: str, locale: str):
        kit = run_build.Kit(region, locale)
        self.kinds = arcana_band.Kinds(catalog.arcana(paths.WIKI, region, locale))
        self.panel = observer_panel.PanelKit(kit.things)
        self.text = run_unread.TextReader(threads=2)

    def band(self, game: dict) -> arcana_band.Band:
        content = game["content"]
        return arcana_band.Band(self.kinds, self.panel, self.text, run_unread.lanes_of(content),
                                run_unread.people_by_side(content, games.roster(game["id"])))


def look(kit: Kit, game: dict, frames) -> dict:
    """Reads the bands on frames (second, frame) of a game, keeping the frames that show one."""
    band = kit.band(game)
    kept, seen, without = os.path.join(FRAMES, game["id"]), 0, 0
    for t, f in frames:
        if not arcana_band.shows_band(f):
            without += 1
            if len(band.frames) == 2 and without >= AFTER:
                break
            continue
        without, seen = 0, seen + 1
        os.makedirs(kept, exist_ok=True)
        cv2.imwrite(os.path.join(kept, f"{t:.1f}.png"), f[arcana_band.TOP:arcana_band.BOTTOM])
        band.add(f)
    return {"frames": seen, "sides": dict(band.frames), "unsure": dict(band.unsure), "loadouts": band.result(),
            "layout": arcana_band.NAME}


def kept_frames(game_id: str):
    """The kept band frames of a game, as whole frames."""
    kept = glob.glob(os.path.join(FRAMES, game_id, "*.png"))
    for path in sorted(kept, key=lambda p: float(os.path.basename(p)[:-4])):
        f = np.zeros((1080, 1920, 3), np.uint8)
        f[arcana_band.TOP:arcana_band.BOTTOM] = cv2.imread(path)
        yield float(os.path.basename(path)[:-4]), f


def write(game: dict, video: str, reading: dict, began: float, fetched: int) -> None:
    os.makedirs(OUT, exist_ok=True)
    result = {"gameId": game["id"], "version": game["version"], "tournament": game.get("tournament"), "video": video,
              "start": game["content"].get("sourceTimestampSeconds"), **reading, "bytes": fetched,
              "seconds": round(time.perf_counter() - began, 1)}
    with open(os.path.join(OUT, f"{game['id']}.json"), "w", encoding="utf-8") as handle:
        json.dump(result, handle, ensure_ascii=False, indent=1)
    colours = sum(len({a["color"] for a in x["arcana"]}) for x in reading["loadouts"])
    log(video, game["content"].get("number"), game["id"][:8], f"{reading['frames']} band frames",
        f"sides {reading['sides']}", f"{len(reading['loadouts'])} players, {colours}/30 colours",
        f"unsure {reading['unsure']}", f"{fetched / 1e6:.1f} MB {result['seconds']}s")


def run_video(video: str, wanted: set[str] | None, again: bool) -> None:
    todo = [g for g in games.in_video(video) if g["content"].get("sourceTimestampSeconds") is not None
            and (not wanted or g["id"] in wanted)
            and (again or not os.path.exists(os.path.join(OUT, f"{g['id']}.json")))]
    if not todo:
        return
    c = todo[0]["content"]
    kit = Kit(c.get("region") or "VN", c.get("locale") or "vi-VN")
    data = ytsource.info(video)
    fmt = ytsource.video_format(data)
    source = dash.DashSource(fmt["url"], {"User-Agent": fmt.get("http_headers", {}).get("User-Agent", "Mozilla/5.0")},
                             refresh=lambda: ytsource.video_format(ytsource.info(video, fresh=0))["url"]).open()
    for n, game in enumerate(todo):
        if n:
            time.sleep(PAUSE)
        began, before = time.perf_counter(), source.bytes
        start = float(game["content"]["sourceTimestampSeconds"])

        def frames():
            seconds, last = list(np.arange(start + FROM, start + UNTIL, STEP)), None
            for k in range(0, len(seconds), 12):
                for t, f in source.keyframes(seconds[k:k + 12], 1920, 1080):
                    if t != last:
                        last = t
                        yield t, f

        try:
            reading = look(kit, game, frames())
        except dash.Blocked:
            raise
        except Exception as error:  # one game failing must not stop the video
            reading = {"frames": 0, "sides": {}, "unsure": {}, "loadouts": [], "error": repr(error)[:400]}
        write(game, video, reading, began, source.bytes - before)


def run_kept(wanted: set[str] | None) -> None:
    """Reads the kept frames of the games read before again."""
    kits: dict[tuple, Kit] = {}
    for path in sorted(glob.glob(os.path.join(OUT, "*.json"))):
        with open(path, encoding="utf-8") as handle:
            before = json.load(handle)
        if wanted and before["gameId"] not in wanted or not before.get("frames"):
            continue
        game = games.by_id(before["gameId"]) if not games.GAMES_FILE else next(
            g for g in games._from_file() if g["id"] == before["gameId"])
        key = (game["content"].get("region") or "VN", game["content"].get("locale") or "vi-VN")
        kit = kits.get(key) or kits.setdefault(key, Kit(*key))
        began = time.perf_counter()
        write(game, before["video"], look(kit, game, kept_frames(game["id"])), began, 0)


def main():
    wanted = set(filter(None, (run_build.opt("games") or "").split(","))) or None
    if sys.argv[1] == "--kept":
        run_kept(wanted)
    else:
        run_video(sys.argv[1].strip(), wanted, "--again" in sys.argv)


if __name__ == "__main__":
    main()
