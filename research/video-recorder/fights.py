"""Teamfights of a game from the moments its scoreboard counted kills and objectives.

Kills that follow each other closely are one fight: a kill whose earliest possible second comes at most GAP seconds
after the last kill of the fight joins it. A fight needs at least two kills in all; a lone pick-off is no teamfight.
Its seconds are those of the kills (the first blow came a little earlier; the reading only sees the scoreboard move).
The team that took more lives is favoured; with as many on both sides, the team that took an objective right after
it. A dragon or the Dark Slayer taken during the fight or within REACH seconds after it places the fight at its pit.

Readings of the earlier video sessions (aov-game-details/{vn,th,tw}/<gameId>.json) come in three shapes; events()
turns each into (kind, side, added, notBefore, clock).

Usage: python fights.py <reading.json> ...   (prints the fights)
"""

from __future__ import annotations

import json
import os
import sys

GAP = 20
REACH = 30
MIN_KILLS = 2
PITS = {"DRAGON": "hang-rong", "SLAYER": "hang-caesar"}
KINDS = {"kills": "KILL", "towers": "TOWER", "slayers": "SLAYER", "dragons": "DRAGON"}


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


def fights_of(evts: list[tuple[str, str, int, float, float]]) -> list[dict]:
    kills = [e for e in evts if e[0] == "KILL"]
    groups: list[list[tuple]] = []
    for e in kills:
        if groups and e[3] - groups[-1][-1][4] <= GAP:
            groups[-1].append(e)
        else:
            groups.append([e])
    score = {"BLUE": 0, "RED": 0}
    out = []
    taken = 0
    for g in groups:
        got = {"BLUE": 0, "RED": 0}
        for e in g:
            got[e[1]] += e[2]
        score["BLUE"] += got["BLUE"]
        score["RED"] += got["RED"]
        if got["BLUE"] + got["RED"] < MIN_KILLS:
            continue
        start, end = round(min(e[3] for e in g)), round(max(e[4] for e in g))
        after = [e for e in evts if e[0] in ("DRAGON", "SLAYER", "TOWER") and start - 5 <= e[4] <= end + REACH]
        favoured = "BLUE" if got["BLUE"] > got["RED"] else "RED" if got["RED"] > got["BLUE"] else None
        if favoured is None and after:
            favoured = after[0][1]
        pit = next((PITS[e[0]] for e in after if e[0] in PITS), None)
        taken += 1
        out.append({"id": f"auto-{taken}", "fromSeconds": start, "toSeconds": max(end, start), "favoured": favoured,
                    "place": pit, "blueKills": got["BLUE"], "redKills": got["RED"], "blueScore": score["BLUE"],
                    "redScore": score["RED"], "highlight": False, "videoId": None, "note": None})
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
