"""Reads the stats screen shown after each game of a video (end_stats.py, ADR-061) and writes a reading a game to
out/stats.

The screen comes a while after the game ends: at once on some broadcasts, after a replay of the last fight or a talk on
others. Key frames from just before the end until UNTIL seconds after it are looked at for the screen's words in the
middle of the picture, or for the banner of a broadcast's own table at the top; once the screen shows, its frames are
read whole and in tiles, kept, and settled together. A table shows its numbers on two pages, so its frames are read
until both have shown. The games of one video come one after another on one broadcast, so the next game is looked at
from a little before where the screen of the one before came.

Usage: python run_stats.py <video> [--games=id,id] [--again]
       python run_stats.py --kept [--games=id,id]   reads the kept frames again, without fetching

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

import dash  # noqa: E402
import end_stats  # noqa: E402
import games  # noqa: E402
import paths  # noqa: E402
import run_build  # noqa: E402
import run_unread  # noqa: E402
import ytsource  # noqa: E402
from reader.text import TextLine  # noqa: E402

OUT = os.path.join(paths.OUT, "stats")
FRAMES = os.path.join(OUT, "frames")
# Seconds around a game's end in the video the screen is looked for, a key frame every STEP seconds (key frames stand
# five or six seconds apart). Once the screen was seen, AFTER frames without it end the look; READ frames of it are
# read at most. A later game of the video is first looked at from EARLIER seconds before where the last screen came.
FROM, UNTIL, STEP, AFTER, READ, EARLIER = -10, 480, 5, 2, 4, 40
# Where the words of the 2026 screens stand on a 1920 by 1080 frame: x from, y from, x to, y to; and the banner of a
# broadcast's table (VICTORY and DEFEAT).
WORDS = (760, 260, 1640, 1000)
BANNER = (200, 100, 1720, 200)
# Seconds between two games, to go easy on YouTube.
PAUSE = 5

log = run_build.log


def _half(frame: np.ndarray, area: tuple[int, int, int, int]) -> np.ndarray:
    x0, y0, x1, y1 = area
    return cv2.resize(frame[y0:y1, x0:x1], None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA)


def shows_screen(text: run_unread.TextReader, frame: np.ndarray) -> bool:
    """Whether the frame shows a stats screen: its words, read on the middle of the frame at half size, or the banner
    of a table at the top."""
    return end_stats.is_screen(text.lines(_half(frame, WORDS))) or end_stats.is_banner(text.lines(_half(frame, BANNER)))


def tiled(text: run_unread.TextReader, frame: np.ndarray) -> list:
    """The lines of the whole frame and of four overlapping quarters: a quarter is read larger, which finds the small
    numbers the whole frame misses."""
    h, w = frame.shape[:2]
    lines = list(text.lines(frame))
    for x0, y0 in ((0, 0), (w // 2 - 60, 0), (0, h // 2 - 60), (w // 2 - 60, h // 2 - 60)):
        for line in text.lines(frame[y0:y0 + h // 2 + 60, x0:x0 + w // 2 + 60]):
            x, y, bw, bh = line.box
            lines.append(type(line)(line.text, (x + x0, y + y0, bw, bh), line.confidence))
    return lines


def look(text: run_unread.TextReader, game: dict, frames) -> dict:
    """Reads the stats screen on frames (second, frame, lines) of a game, keeping the frames that show it and their
    lines. A frame kept before comes with its lines. Only a frame that reads as a screen counts as one: READ of them,
    and more until every page of a table has shown, twice as many at most."""
    content = game["content"]
    seated = {s["side"]: [p["playerId"] for p in s.get("participants") or [] if p.get("playerId")]
              for s in content.get("sides") or []}
    screen = end_stats.Screen(run_unread.people_by_side(content, games.roster(game["id"])), seated)
    kept, seen, without, first = os.path.join(FRAMES, game["id"]), 0, 0, None
    for t, f, lines in frames:
        reading = None
        if lines is not None or shows_screen(text, f):
            if lines is None:
                lines = tiled(text, f)
                os.makedirs(kept, exist_ok=True)
                cv2.imwrite(os.path.join(kept, f"{t:.1f}.jpg"), f, [cv2.IMWRITE_JPEG_QUALITY, 92])
                with open(os.path.join(kept, f"{t:.1f}.lines.json"), "w", encoding="utf-8") as handle:
                    json.dump([{"text": l.text, "box": [round(float(v)) for v in l.box],
                                "confidence": round(l.confidence, 2)} for l in lines], handle, ensure_ascii=False)
            reading = end_stats.read(lines)
        if not reading:
            without += 1
            if seen and without >= AFTER:
                break
            continue
        without, seen, first = 0, seen + 1, first if first is not None else t
        screen.add(reading)
        if seen >= READ and screen.whole() or seen >= 2 * READ:
            break
    return {"frames": seen, "screenAt": first, **screen.result()}


def kept_frames(game_id: str):
    """The kept frames of a game with the lines read on them; a frame whose lines were not kept is read again."""
    kept = glob.glob(os.path.join(FRAMES, game_id, "*.jpg"))
    for path in sorted(kept, key=lambda p: float(os.path.basename(p)[:-4])):
        lines = None
        if os.path.exists(path[:-4] + ".lines.json"):
            with open(path[:-4] + ".lines.json", encoding="utf-8") as handle:
                lines = [TextLine(l["text"], tuple(l["box"]), l["confidence"]) for l in json.load(handle)]
        yield float(os.path.basename(path)[:-4]), None if lines else cv2.imread(path), lines


def write(game: dict, video: str, end: float, reading: dict, began: float, fetched: int) -> None:
    os.makedirs(OUT, exist_ok=True)
    at = reading.get("screenAt")
    result = {"gameId": game["id"], "version": game["version"], "tournament": game.get("tournament"), "video": video,
              "end": end, "after": round(at - end, 1) if at is not None else None, **reading, "bytes": fetched,
              "seconds": round(time.perf_counter() - began, 1)}
    with open(os.path.join(OUT, f"{game['id']}.json"), "w", encoding="utf-8") as handle:
        json.dump(result, handle, ensure_ascii=False, indent=1)
    players = reading.get("players") or []
    kda = sum(1 for p in players if p["kills"] is not None)
    damage = sum((p["damageDealt"] is not None) + (p["damageTaken"] is not None) for p in players)
    log(video, game["content"].get("number"), game["id"][:8], f"{reading['frames']} screen frames",
        f"after {result['after']}s", f"sides {sorted(reading.get('sides') or {})}", f"K/D/A {kda}/10",
        f"damage {damage}/20", f"unsure {reading.get('unsure')}", reading.get("error", ""),
        f"{fetched / 1e6:.1f} MB {result['seconds']}s")


def run_video(video: str, wanted: set[str] | None, again: bool) -> None:
    todo = [g for g in games.in_video(video) if g["content"].get("sourceTimestampSeconds") is not None
            and g["content"].get("durationSeconds") and (not wanted or g["id"] in wanted)
            and (again or not os.path.exists(os.path.join(OUT, f"{g['id']}.json")))]
    if not todo:
        return
    text = run_unread.TextReader(threads=2)
    data = ytsource.info(video)
    fmt = ytsource.video_format(data)
    source = dash.DashSource(fmt["url"], {"User-Agent": fmt.get("http_headers", {}).get("User-Agent", "Mozilla/5.0")},
                             refresh=lambda: ytsource.video_format(ytsource.info(video, fresh=0))["url"]).open()
    learned = None
    for n, game in enumerate(todo):
        if n:
            time.sleep(PAUSE)
        began, before = time.perf_counter(), source.bytes
        _, end = games.video_span(game["content"])

        def frames(lo: float, hi: float):
            seconds, last = list(np.arange(end + lo, end + hi, STEP)), None
            for k in range(0, len(seconds), 12):
                for t, f in source.keyframes(seconds[k:k + 12], 1920, 1080):
                    if t != last:
                        last = t
                        yield t, f, None

        try:
            lo = max(FROM, learned - EARLIER) if learned is not None else FROM
            reading = look(text, game, frames(lo, UNTIL))
            if not reading["frames"] and lo > FROM:
                reading = look(text, game, frames(FROM, lo + STEP))
            if reading["frames"]:
                learned = reading["screenAt"] - end
        except dash.Blocked:
            raise
        except Exception as error:  # one game failing must not stop the video
            reading = {"frames": 0, "screenAt": None, "sides": {}, "players": [], "unsure": {},
                       "error": repr(error)[:400]}
        write(game, video, end, reading, began, source.bytes - before)


def run_kept(wanted: set[str] | None) -> None:
    """Reads the kept frames of the games read before again."""
    text = run_unread.TextReader(threads=2)
    for path in sorted(glob.glob(os.path.join(OUT, "*.json"))):
        with open(path, encoding="utf-8") as handle:
            before = json.load(handle)
        if wanted and before["gameId"] not in wanted or not before.get("frames"):
            continue
        game = games.by_id(before["gameId"]) if not games.GAMES_FILE else next(
            g for g in games._from_file() if g["id"] == before["gameId"])
        began = time.perf_counter()
        write(game, before["video"], before["end"], look(text, game, kept_frames(game["id"])), began, 0)


def main():
    wanted = set(filter(None, (run_build.opt("games") or "").split(","))) or None
    if sys.argv[1] == "--kept":
        run_kept(wanted)
    else:
        run_video(sys.argv[1].strip(), wanted, "--again" in sys.argv)


if __name__ == "__main__":
    main()
