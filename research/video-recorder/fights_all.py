"""Fights of every game read by the earlier per-overlay video sessions, one file per game in out/fights.

Usage: python fights_all.py <folder with vn/, th/, tw/ readings>
"""

from __future__ import annotations

import glob
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import fights  # noqa: E402
import paths  # noqa: E402

OUT = os.path.join(paths.OUT, "fights")


def main(source: str) -> None:
    os.makedirs(OUT, exist_ok=True)
    total = count = empty = 0
    for region in ("vn", "th", "tw"):
        for f in glob.glob(os.path.join(source, region, "*.json")):
            r = json.load(open(f, encoding="utf-8"))
            gid = r.get("gameId")
            if not gid:
                continue
            events = fights.events(r)
            found = fights.fights_of(events)
            count += 1
            total += len(found)
            empty += not events
            with open(os.path.join(OUT, f"{gid}.json"), "w", encoding="utf-8") as handle:
                json.dump({"gameId": gid, "region": region, "kills": sum(e[2] for e in events if e[0] == "KILL"),
                           "fights": found}, handle, ensure_ascii=False)
    print(count, "games,", total, "fights,", empty, "without kill events")


if __name__ == "__main__":
    main(sys.argv[1])
