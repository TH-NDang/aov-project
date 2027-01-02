"""Teamfights of games whose start in the video is known and whose timeline has none yet: from a key frame every STEP
seconds, the kills on the score bar tell when lives were taken (kill_score.py, score_line.py, fights.py) and the small
map where (small_map.py). The counters beside the kills tell what each team took (counters.py): these objectives fill a
timeline without events.

Usage: python run_fights.py "<tournament name>" ["<tournament name>" ...] [--rest=20] [--limit=N] [--kept] [--again]
Writes out/fights/<gameId>.json, where patches.py takes it up; rerunning skips games read before. The frames are kept
small (kept_frames.py), also by run_build.py while it reads builds: a game that has them asks YouTube for nothing, and
--kept reads only such games. --kept --again reads those read before once more, after the reading got better or the
stats screen's numbers came in. Stops at the first refusal by YouTube.
"""

from __future__ import annotations

import json
import os
import sys
import time
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import paths  # noqa: E402,F401  (puts the image reader on the path)

import numpy as np  # noqa: E402

import counters  # noqa: E402
import dash  # noqa: E402
import fights  # noqa: E402
import games  # noqa: E402
import kept_frames  # noqa: E402
import kill_score  # noqa: E402
import run_build  # noqa: E402
import score_line  # noqa: E402
import small_map  # noqa: E402
import ytsource  # noqa: E402

OUT = os.path.join(paths.OUT, "fights")
STEP = 15
MIN_FRAMES = 3
log = run_build.log
OFF = 4  # a clock further from where the game should be is a replay, or a misreading
FAR = 90  # no recorded start is further off than this; a clock that is, was misread
STRAY = 3  # frames whose clocks agree on another distance than the recorded one: no replay any more
AROUND = 6  # seconds before and after the kills in which the small map still shows the fight
MIN_READ = 0.6  # share of a game's frames, pauses apart, whose score must be read
# The stats screen of this league draws an 8 that was now and then read as a 9 or a 1 (13 teams' towers of 308, one of
# 987 elsewhere): its team numbers say nothing here. Players' kills that are all known were checked by their sum.
DOUBTED = "Garena Challenger Series"


def board(game: dict, side: str) -> dict:
    """A team's own numbers on the stats screen after the game, as far as they can be believed."""
    sides = [] if (game.get("tournament") or "").startswith(DOUBTED) else game["content"].get("sides") or []
    return next((s.get("stats") or {} for s in sides if s["side"] == side), {})


def final_kills(game: dict) -> dict[str, int | None]:
    """Each team's kills by the game's statistics: those of its five players, else the team's own. None when neither
    is known."""
    out: dict[str, int | None] = {"BLUE": None, "RED": None}
    for side in game["content"].get("sides") or []:
        got = [(p.get("stats") or {}).get("kills") for p in side.get("participants") or []]
        whole = len(got) == 5 and all(k is not None for k in got)
        out[side["side"]] = sum(got) if whole else board(game, side["side"]).get("kills")
    return out


def final_towers(game: dict) -> dict[str, int | None]:
    """The towers each team has surely taken by the end of the game."""
    winner = game["content"].get("winner")
    return {side: counters.sure_towers(board(game, side).get("towers"), lost=winner not in (None, side))
            for side in ("BLUE", "RED")}


def clocks(rows: list[dict], expected: list[float]) -> tuple[list[float | None], float]:
    """The game second of each frame, None for a replay, and how far the recorded start is off.

    A start recorded a few seconds off moves every clock alike: the shift most frames agree on is taken out first.
    """
    shifts = [r["clock"] - e for r, e in zip(rows, expected)
              if r["clock"] is not None and abs(r["clock"] - e) <= FAR]
    shift = 0.0
    if len(shifts) >= 3:
        shift = max(shifts, key=lambda s: sum(abs(s - o) <= 2 for o in shifts))
        if sum(abs(shift - o) <= 2 for o in shifts) < 0.5 * len(shifts):
            shift = 0.0
    out: list[float | None] = []
    for r, e in zip(rows, expected):
        off = None if r["clock"] is None else abs(r["clock"] - e - shift)
        if off is not None and off <= OFF:
            out.append(float(r["clock"]))
        elif off is None or min(off % 60, -off % 60) <= 2:  # not read, or only its minutes misread
            out.append(e + shift)
        else:
            out.append(None)
    return out, shift


def strays(rows: list[dict], expected: list[float], seconds: list[float | None], times: list[float]) -> list[dict]:
    """Stretches of the video in which the game's clock runs on at another distance than the game's marks say: no
    replay lasts that long, so a pause is missing from the game or its start is wrong. Their kills are left out, since
    they would be shown at the wrong place of the video."""
    out: list[dict] = []
    run: list[int] = []

    def close():
        if len(run) >= STRAY:
            out.append({"from": times[run[0]], "to": times[run[-1]],
                        "off": round(rows[run[0]]["clock"] - expected[run[0]], 1)})

    for i, row in enumerate(rows):
        if seconds[i] is not None or row["clock"] is None:
            continue
        if run and abs(row["clock"] - expected[i] - rows[run[0]]["clock"] + expected[run[0]]) > 2:
            close()
            run = []
        run.append(i)
    close()
    return out


def where_of(frames: list[tuple[float, list]]):
    """The place of the heroes between two game seconds, by the frames near them: the heaviest meeting wins."""
    def where(first: float, last: float) -> str | None:
        votes: Counter = Counter()
        for clock, seen in frames:
            away = max(first - clock, clock - last, 0)
            met = small_map.meeting(seen) if away <= AROUND else None
            if met:
                votes[small_map.place(met[0], met[1])] += met[4] * (1 - away / (2 * AROUND))
        return votes.most_common(1)[0][0] if votes else None
    return where


def read_game(game: dict, scores: kill_score.KillScores) -> dict:
    """The game's fights from its kept frames, with the readings they come from."""
    content = game["content"]
    begin, end = games.video_span(content)
    to_game = games.video_to_game(content)
    pictures = [(t, p) for t, p in kept_frames.load(game["id"]) if begin <= t <= end + 5]
    result = {"gameId": game["id"], "tournament": game.get("tournament"), "frames": len(pictures), "fights": [],
              "objectives": []}
    if len(pictures) < MIN_FRAMES:
        return {**result, "status": "NO_FRAMES"}
    bars = [kept_frames.part(p, "bar") for _, p in pictures]
    clock_place = scores.clock_place(bars)
    look, rows = scores.read(bars, clock_place)
    expected = [to_game(t) for t, _ in pictures]
    seconds, shift = clocks(rows, expected)
    kept = sorted((s, i) for i, s in enumerate(seconds) if s is not None)
    final = final_kills(game)
    events: list[tuple] = []
    last = {}
    for side, name in (("BLUE", "blue"), ("RED", "red")):
        readings = [rows[i][name] for _, i in kept]
        line = score_line.fit(readings, final[side])
        last[side] = line[-1] if line else None
        events += score_line.gains("KILL", side, [s for s, _ in kept], readings, line,
                                   end=content.get("durationSeconds"), final=final[side])
    square = small_map.find_map([kept_frames.part(p, "map") for _, p in pictures])
    # A frame without a score shows no game: an advertisement, the players, the stage.
    maps = [(s, kept_frames.part(pictures[i][1], "map")) for s, i in kept if rows[i]["blue"] and rows[i]["red"]]
    still = small_map.usual([m for _, m in maps])
    seen = [(s, small_map.heroes(m, square, still)) for s, m in maps] if square else []
    read = sum(bool(rows[i]["blue"] and rows[i]["red"]) for _, i in kept)
    result.update(look=look, shift=round(shift, 1), live=len(kept), read=read,
                  strays=strays(rows, expected, seconds, [t for t, _ in pictures]), map=square, last=last, final=final,
                  events=events, rows=[{"second": s, **rows[i]} for s, i in kept])
    # All the frames of a pause share one second of the game and show the players, not the score.
    if read < MIN_READ * len({round(s) for s, _ in kept}) or not kept:
        return {**result, "status": "NO_SCORE"}
    shown = [(s, i) for s, i in kept if rows[i]["blue"] and rows[i]["red"]]
    counted = counters.read(scores, [bars[i] for _, i in shown], [s for s, _ in shown], look, clock_place)
    result["counters"] = counters.share_read(counted)
    if min(result["counters"].values(), default=0) >= counters.MIN_READ:
        taken = counters.taken([s for s, _ in shown], counted, final_towers(game), content.get("durationSeconds"))
        events += taken
        result["objectives"] = counters.timeline(taken, content.get("durationSeconds"))
    result["fights"] = fights.fights_of(sorted(events, key=lambda e: e[4]), where_of(seen))
    return {**result, "status": "OK"}


def fetch(video: str, todo: list[dict]) -> None:
    """Keeps the frames of the games that have none yet."""
    todo = [g for g in todo if not kept_frames.has(g["id"])]
    if not todo:
        return
    fmt = ytsource.video_format(ytsource.info(video))
    source = dash.DashSource(fmt["url"], {"User-Agent": fmt.get("http_headers", {}).get("User-Agent", "Mozilla/5.0")},
                             refresh=lambda: ytsource.video_format(ytsource.info(video, fresh=0))["url"]).open()
    for game in todo:
        begin, end = games.video_span(game["content"])
        before = source.bytes
        # A few at a time: whole frames of a long game would not fit in the laptop's memory.
        seconds = list(np.arange(begin + 5, end, STEP)) + kept_frames.closing(end)
        for k in range(0, len(seconds), 12):
            for t, frame in source.keyframes(seconds[k:k + 12], 1920, 1080):
                kept_frames.keep(game["id"], t, frame)
        log(video, game["content"].get("number"), game["id"][:8], f"{(source.bytes - before) / 1e6:.1f} MB")


def wanted(game: dict, again: bool) -> bool:
    """A game without fights, or one that only lacks objectives and whose frames are kept: no video is fetched for
    objectives alone. With `again` also a game read before whose frames are kept, whatever it has by now."""
    content = game["content"]
    kept = kept_frames.has(game["id"])
    lacks = not (content.get("timeline") or {}).get("fights") or games.lacks_objectives(content) and kept
    if again:
        return lacks or kept and read_last(game["id"]) is not None
    return lacks and not read_before(game["id"])


def read_last(game_id: str) -> dict | None:
    """What the last reading of a game gave."""
    path = os.path.join(OUT, f"{game_id}.json")
    if not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def read_before(game_id: str) -> bool:
    reading = read_last(game_id)
    if reading is None:
        return False
    # Readings of before the counters were read are made anew where the frames are kept.
    return reading.get("status", "OK") == "NO_SCORE" or "objectives" in reading or not kept_frames.has(game_id)


def told_before(last: dict | None) -> list[dict]:
    """The fights and objectives every earlier reading of a game gave: apply_fills.py puts a better reading in the
    place of one of them, and of nothing else."""
    if last is None:
        return []
    told = {part: last.get(part) or [] for part in ("fights", "objectives")}
    return [*(last.get("told") or []), *([told] if any(told.values()) else [])]


def main():
    names = [a for a in sys.argv[1:] if not a.startswith("--")]
    rest = float(run_build.opt("rest", 20))
    limit = int(run_build.opt("limit", 10 ** 9))
    only_kept, again = "--kept" in sys.argv, "--again" in sys.argv
    os.makedirs(OUT, exist_ok=True)
    videos: dict[str, list[dict]] = {}
    for g in games.timed_by_tournament(names):
        video = games.video_id(g["content"].get("sourceUrl"))
        if video and wanted(g, again) and (not only_kept or kept_frames.has(g["id"])):
            videos.setdefault(video, []).append(g)
    log(f"{sum(len(v) for v in videos.values())} games without fights or objectives to read in {len(videos)} videos")
    scores = kill_score.KillScores()
    for video, todo in sorted(videos.items())[:limit]:
        asked = not all(kept_frames.has(g["id"]) for g in todo)
        try:
            fetch(video, todo)
        except (ytsource.Refused, dash.Blocked) as error:
            with open(os.path.join(paths.OUT, "STOPPED.txt"), "w", encoding="utf-8") as handle:
                handle.write(f"{video}: {error!r}\n")
            log(video, "stopped:", repr(error)[:200])
            return
        for game in todo:
            r = {**read_game(game, scores), "told": told_before(read_last(game["id"]))}
            with open(os.path.join(OUT, f"{game['id']}.json"), "w", encoding="utf-8") as handle:
                json.dump(r, handle, ensure_ascii=False)
            for stray in r.get("strays") or []:
                log(video, game["content"].get("number"), game["id"][:8], f"the clock is {stray['off']:+.0f} s off from",
                    f"{stray['from']:.0f} to {stray['to']:.0f}: a pause or the start is wrong")
            log(video, game["content"].get("number"), game["id"][:8], r["status"], r.get("look"),
                f"score on {r.get('read')}/{r.get('live')} of {r['frames']} frames, last {r.get('last')}",
                f"known {r.get('final')}, {len(r['fights'])} fights, {len(r['objectives'])} objectives",
                f"counters {r.get('counters')}")
        if asked:
            time.sleep(rest)


if __name__ == "__main__":
    main()
