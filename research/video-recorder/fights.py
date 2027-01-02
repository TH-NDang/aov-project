"""Teamfights of a game from the moments its scoreboard counted kills and objectives.

Each reading of the scoreboard only bounds a kill: it came after the last frame with the old number and before the
first with the new one. Its second is taken as the middle of the two. Kills at most GAP seconds apart are one fight; a
fight needs at least two kills in all, a lone pick-off is no teamfight. It opens LEAD seconds before the first kill, as
fights recorded by hand do, and a little more when the frames lie far apart.

The team that took more lives is favoured; with as many on both sides, the team that took an objective right after it.
The fight's place is where both teams' heroes stand together on the small map (`where`), when frames were kept; else
the pit of a dragon or Dark Slayer taken during the fight or within REACH seconds after it.

Readings of the earlier video sessions (aov-game-details/{vn,th,tw}/<gameId>.json) come in three shapes; events()
turns each into (kind, side, added, notBefore, clock).

Usage: python fights.py <reading.json> ...   (prints the fights)
"""

from __future__ import annotations

import json
import os
import sys
from collections.abc import Callable

GAP = 24
LEAD = 8
TAIL = 3
REACH = 30
MIN_KILLS = 2
LOOSE = 45  # a kill known only to this many seconds counts in the score but places no fight
PITS = {"DRAGON": "hang-rong", "SLAYER": "hang-caesar"}
OBJECTIVES = ("DRAGON", "SLAYER", "BOSS", "TOWER")
KINDS = {"kills": "KILL", "towers": "TOWER", "slayers": "SLAYER", "dragons": "DRAGON", "bosses": "BOSS"}


def events(reading: dict) -> list[tuple[str, str, int, float, float]]:
    """(kind KILL|TOWER|DRAGON|SLAYER, side that scored, how many, earliest game second, game second seen)."""
    out = []
    if isinstance(reading.get("events"), list):  # Taiwan
        for e in reading["events"]:
            added = (e.get("countAfter") or 0) - (e.get("countBefore") or 0)
            if added > 0 and e.get("clock") is not None:
                out.append((e["type"], e["side"], added, e["clock"] - (e.get("resolutionSeconds") or 0), e["clock"]))
    elif isinstance(reading.get("timeline"), dict):  # Thailand
        for e in reading["timeline"].get("events") or []:
            if e.get("clock") is None or not e.get("added"):
                continue
            lo = e.get("clockAfter")
            lo = min(lo, e["clock"]) if lo is not None else e["clock"]
            out.append((e["type"], e["side"], e["added"], lo, e["clock"]))
    elif isinstance(reading.get("objectiveEvents"), list):  # Vietnam: running totals
        last: dict[tuple[str, str], int] = {}
        for e in sorted(reading["objectiveEvents"], key=lambda e: e.get("game") or 0):
            kind = KINDS.get(e.get("kind"))
            if not kind or e.get("game") is None:
                continue
            before = last.get((kind, e["side"]), 0)
            added = (e.get("value") or 0) - before
            last[(kind, e["side"])] = e.get("value") or 0
            if added > 0:
                lo = e.get("gameNotBefore")
                out.append((kind, e["side"], added, lo if lo is not None else e["game"], e["game"]))
    return sorted(out, key=lambda e: e[4])


def middle(event: tuple) -> float:
    return (event[3] + event[4]) / 2


def fights_of(evts: list[tuple[str, str, int, float, float]],
              where: Callable[[float, float], str | None] | None = None) -> list[dict]:
    """The fights as Fight JSON. `where` gives the place where the heroes met between two game seconds."""
    groups: list[list[tuple]] = []
    for e in sorted((e for e in evts if e[0] == "KILL"), key=middle):
        if groups and middle(e) - middle(groups[-1][-1]) <= GAP:
            groups[-1].append(e)
        else:
            groups.append([e])
    score = {"BLUE": 0, "RED": 0}
    out: list[dict] = []
    for g in groups:
        got = {"BLUE": 0, "RED": 0}
        for e in g:
            got[e[1]] += e[2]
        score["BLUE"] += got["BLUE"]
        score["RED"] += got["RED"]
        if got["BLUE"] + got["RED"] < MIN_KILLS or any(e[4] - e[3] > LOOSE for e in g):
            continue
        first, last = g[0], g[-1]
        start = round(middle(first) - LEAD - (first[4] - first[3]) / 4)
        end = round(middle(last) + TAIL + (last[4] - last[3]) / 4)
        start = max(start, out[-1]["toSeconds"] if out else 0)
        after = [e for e in evts if e[0] in OBJECTIVES and first[3] - 5 <= e[4] <= last[4] + REACH]
        favoured = "BLUE" if got["BLUE"] > got["RED"] else "RED" if got["RED"] > got["BLUE"] else None
        if favoured is None and after:
            favoured = after[0][1]
        place = where(first[3], last[4]) if where else None
        place = place or next((PITS[e[0]] for e in after if e[0] in PITS), None)
        out.append({"id": f"auto-{len(out) + 1}", "fromSeconds": start, "toSeconds": max(end, start + 1),
                    "favoured": favoured, "place": place, "blueKills": got["BLUE"], "redKills": got["RED"],
                    "blueScore": score["BLUE"], "redScore": score["RED"], "highlight": False, "videoId": None,
                    "note": None})
    return out


def main():
    for f in sys.argv[1:]:
        reading = json.load(open(f, encoding="utf-8"))
        fs = fights_of(events(reading))
        print(os.path.basename(f), len(fs), "fights")
        for x in fs:
            print(f"  {x['fromSeconds']:5}-{x['toSeconds']:5} {x['blueKills']}:{x['redKills']} score"
                  f" {x['blueScore']}:{x['redScore']} {x['favoured']} {x['place']}")


if __name__ == "__main__":
    main()
