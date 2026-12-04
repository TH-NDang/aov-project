"""Where the games of a video are, from the game clock read on sparse key frames.

Every frame whose clock reads gives an offset: the video second minus the clock. All readings of one stretch of play
share it, a pause raises it by the pause's length, and the next game starts it afresh. So:

1. Read the clock on a key frame every `step` seconds (720p is enough for the clock).
2. Cluster the readings by offset; clusters of fewer than three readings are replays or misreadings.
3. Chain clusters into games: a later cluster continues a game when its offset is higher by at most a long pause and
   its clock picks up where the game's clock stopped. Readings between two such clusters that show one frozen clock
   tell where the pause began.
4. Match the games found to the database games of the video in order, by their duration.

A game's start in the video is its first offset (clock 0:00), as the recorded games store it.

Usage: python scan.py <videoId> [--step=60] [--height=720]
"""

from __future__ import annotations

import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402

import paths  # noqa: E402

CACHE = os.path.join(paths.CACHE, "scan")
OUT = os.path.join(paths.OUT, "scan")
SAME = 4            # seconds two readings of one stretch of play may differ in offset
LONGEST_PAUSE = 1800
CLUSTER = 3


def log(*parts):
    print(time.strftime("%H:%M:%S"), *parts, flush=True)


def opt(name, default=None):
    hit = next((a for a in sys.argv[1:] if a.startswith(f"--{name}=")), None)
    return hit.split("=", 1)[1] if hit else default


def readings(video: str, step: float = 60, height: int = 720, source=None) -> tuple[list[list], float]:
    """[[video second, clock seconds or None, text]] of key frames every `step` seconds, cached per video and step."""
    import dash
    import ytsource
    from clock import read_clock

    os.makedirs(CACHE, exist_ok=True)
    file = os.path.join(CACHE, f"{video}_{int(step)}_{height}.json")
    if os.path.exists(file):
        data = json.load(open(file, encoding="utf-8"))
        return data["readings"], data["duration"]
    data = ytsource.info(video)
    fmt = ytsource.video_format(data, height)
    if source is None:
        agent = fmt.get("http_headers", {}).get("User-Agent", "Mozilla/5.0")
        source = dash.DashSource(fmt["url"], {"User-Agent": agent},
                                 refresh=lambda: ytsource.video_format(ytsource.info(video, fresh=0), height)["url"],
                                 pause=0.3).open()
    duration = float(data.get("duration") or source.frags[-1][0])
    width = int(round(fmt.get("width") or height * 16 / 9))
    partial = file + ".part"
    out, upto = [], 0
    if os.path.exists(partial):
        saved = json.load(open(partial, encoding="utf-8"))
        out, upto = saved["readings"], saved["upto"]
    seconds = list(np.arange(step / 2, duration - 5, step))
    for k in range(upto, len(seconds), 48):
        for t, frame in source.keyframes(seconds[k:k + 48], width, height):
            c, text = read_clock(frame)
            out.append([round(float(t), 2), c, text])
        with open(partial, "w", encoding="utf-8") as handle:
            json.dump({"upto": k + 48, "readings": out}, handle, ensure_ascii=False)
        log(video, f"{min(k + 48, len(seconds))}/{len(seconds)} frames, {source.bytes / 1e6:.1f} MB,"
                   f" network {source.waited:.0f}s, renewals {source.renewals}")
    if os.path.exists(partial):
        os.remove(partial)
    with open(file, "w", encoding="utf-8") as handle:
        json.dump({"video": video, "step": step, "height": height, "duration": duration, "bytes": source.bytes,
                   "readings": out}, handle, ensure_ascii=False)
    return out, duration


def clusters(rows: list[list]) -> list[dict]:
    """Readings of one offset, in video order: {offset, first, last (video seconds), clocks}."""
    timed = sorted((t, c) for t, c, _ in rows if c is not None)
    groups: list[dict] = []
    for t, c in sorted(timed, key=lambda r: r[0] - r[1]):
        o = t - c
        if groups and o - groups[-1]["offsets"][-1] <= SAME:
            groups[-1]["offsets"].append(o)
            groups[-1]["points"].append((t, c))
        else:
            groups.append({"offsets": [o], "points": [(t, c)]})
    out = []
    for g in groups:
        if len(g["points"]) < CLUSTER:
            continue
        pts = sorted(g["points"])
        # Clock and video must run together: drop readings that go back in clock.
        clean = [pts[0]]
        for t, c in pts[1:]:
            if c >= clean[-1][1]:
                clean.append((t, c))
        if len(clean) < CLUSTER:
            continue
        out.append({"offset": float(np.median([t - c for t, c in clean])), "first": clean[0][0], "last": clean[-1][0],
                    "firstClock": clean[0][1], "lastClock": clean[-1][1], "count": len(clean)})
    return sorted(out, key=lambda g: g["first"])


def games_in(rows: list[list], step: float) -> list[dict]:
    """Games found in the readings, in video order: {start, end, lastClock, pauses[{atSeconds, durationSeconds, sure}],
    count}. end is the video second of the last reading; the true end lies up to one step later."""
    parts = clusters(rows)
    games: list[dict] = []
    for p in parts:
        g = games[-1] if games else None
        if g is not None:
            gap = p["offset"] - g["offset"]
            resumes = g["lastClock"] - SAME <= p["firstClock"] <= g["lastClock"] + step * 1.5 + SAME
            if 0 < gap <= LONGEST_PAUSE and resumes and p["first"] > g["last"]:
                frozen = [c for t, c, _ in rows if c is not None and g["last"] < t < p["first"]
                          and g["lastClock"] - 1 <= c <= p["firstClock"] + 1 and t - c > g["offset"] + SAME]
                at = int(np.median(frozen)) if frozen else int((g["lastClock"] + p["firstClock"]) / 2)
                g["pauses"].append({"atSeconds": at, "durationSeconds": int(round(gap)), "sure": bool(frozen)})
                g.update(offset=p["offset"], last=p["last"], lastClock=p["lastClock"], count=g["count"] + p["count"])
                continue
        games.append({"start": int(round(p["offset"])), "offset": p["offset"], "first": p["first"], "last": p["last"],
                      "firstClock": p["firstClock"], "lastClock": p["lastClock"], "count": p["count"], "pauses": []})
    for g in games:
        g["end"] = g.pop("last")
        g.pop("offset")
    return games


def match(found: list[dict], db: list[dict], step: float) -> list[tuple[dict | None, dict | None]]:
    """Pairs (found game, database game) in order, by dynamic programming on how well the clock fits the recorded
    duration: the last clock read lies at most a step (and a margin for the victory screen) before the duration."""

    def cost(f, d):
        duration = d["content"].get("durationSeconds")
        if not duration:
            return 0.5
        short = duration - f["lastClock"]
        if short < -SAME or short > step + 90:
            return None
        return min(1.0, abs(short - step / 2) / (step + 90))

    n, m = len(found), len(db)
    skip = 1.2
    best = np.full((n + 1, m + 1), np.inf)
    back = {}
    best[0, :] = np.arange(m + 1) * skip
    best[:, 0] = np.arange(n + 1) * skip
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            options = [(best[i - 1, j] + skip, (i - 1, j)), (best[i, j - 1] + skip, (i, j - 1))]
            c = cost(found[i - 1], db[j - 1])
            if c is not None:
                options.append((best[i - 1, j - 1] + c, (i - 1, j - 1)))
            best[i, j], back[(i, j)] = min(options, key=lambda o: o[0])
    pairs = []
    i, j = n, m
    while i > 0 or j > 0:
        if i == 0:
            pairs.append((None, db[j - 1]))
            j -= 1
            continue
        if j == 0:
            pairs.append((found[i - 1], None))
            i -= 1
            continue
        pi, pj = back[(i, j)]
        pairs.append((found[i - 1] if pi < i else None, db[j - 1] if pj < j else None))
        i, j = pi, pj
    return pairs[::-1]


def db_games(video: str) -> list[dict]:
    """Database games of the video in the order they were played: by series time, then game number."""
    import games
    rows = games._query(f"""select json_build_object('id', g.id, 'version', g.version, 'content', g.content,
            'scheduledAt', s.content->>'scheduledAt', 'tournament', t.content->>'name')::text
        from tournament.game g join tournament.series s on s.id::text = g.content->>'seriesId'
        join tournament.tournament t on t.id::text = s.content->>'tournamentId'
        where g.deleted_at is null and g.content->>'sourceUrl' like '%{video}%'""")
    out = [json.loads(r) for r in rows]
    return sorted(out, key=lambda g: (float(g.get("scheduledAt") or 0), g["content"].get("number") or 0))


def main():
    video = sys.argv[1]
    step = float(opt("step", 60))
    height = int(opt("height", 720))
    t0 = time.perf_counter()
    rows, duration = readings(video, step, height)
    read = sum(1 for r in rows if r[1] is not None)
    log(video, f"{len(rows)} frames, {read} clocks, {time.perf_counter() - t0:.0f}s")
    found = games_in(rows, step)
    db = db_games(video)
    pairs = match(found, db, step)
    os.makedirs(OUT, exist_ok=True)
    result = []
    for f, d in pairs:
        known = d["content"].get("sourceTimestampSeconds") if d else None
        entry = {"found": f, "gameId": d["id"] if d else None, "number": d["content"].get("number") if d else None,
                 "durationSeconds": d["content"].get("durationSeconds") if d else None, "storedStart": known}
        result.append(entry)
        print(f"  {'-' if not f else f['start']:>6} last clock {'-' if not f else f['lastClock']:>5}"
              f" pauses {'-' if not f else [(p['atSeconds'], p['durationSeconds']) for p in f['pauses']]}"
              f"  | {'-' if not d else d['id'][:8]} #{entry['number']} dur {entry['durationSeconds']} stored {known}")
    with open(os.path.join(OUT, f"{video}.json"), "w", encoding="utf-8") as handle:
        json.dump({"video": video, "step": step, "duration": duration, "games": result}, handle, ensure_ascii=False,
                  indent=1)


if __name__ == "__main__":
    main()
