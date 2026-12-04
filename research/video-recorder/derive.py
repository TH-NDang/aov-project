"""Binding and build steps from what a game's frames showed, kept apart from the reading so that a better rule can be
run again over results already read, without fetching a frame.

A result file holds, per panel strip, its place, the hero icons seen beside it and every observation of its slots,
and the game's participants as the database had them. derive() fills in rows (with their build steps) and notes.

Usage: python derive.py out/builds/<gameId>.json ...   (rewrites the files in place)
"""

from __future__ import annotations

import json
import os
import sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import build_path  # noqa: E402
import grid  # noqa: E402
import paths  # noqa: E402


def derive(result: dict, by_id: dict) -> None:
    people = result.get("participants") or []
    rows = []
    for s in result.get("strips") or []:
        if not isinstance(s, dict):
            return
        x0, y, pitch, side = s["box"]
        strip = grid.Strip(x0, y, pitch, side, heroes=Counter(s.get("votes") or {}))
        rows.append(build_path.Row(strip, seen=[build_path.Observation(t, items, unknown)
                                                for t, items, unknown in s.get("observations") or []],
                                   unseen=s.get("unseen", 0)))
    notes = build_path.bind(rows, people)
    by_hero = {p["heroId"]: p for p in people}
    out_rows = []
    for r in rows:
        if not r.hero:
            out_rows.append({"side": r.side, "heroId": None, "observed": len(r.seen), "unobserved": r.unseen})
            continue
        p = by_hero[r.hero]
        tiers = Counter(by_id[i].get("category") for o in r.seen for i in o.items if i in by_id)
        physical = tiers.get("cong", 0) >= tiers.get("phep", 0)
        steps, row_notes = build_path.steps_of(r.seen, by_id, physical, p.get("end"), p.get("endComplete", False))
        out_rows.append({"side": p["side"], "lane": p["lane"], "heroId": r.hero, "hero": p.get("heroName"),
                         "playerId": p.get("playerId"), "observed": len(r.seen), "unobserved": r.unseen,
                         "steps": steps, "notes": row_notes, "names": [by_id[s["item"]]["name"] for s in steps],
                         "last": [by_id[i]["name"] for i in (r.seen[-1].items if r.seen else []) if i in by_id],
                         "lastSecond": round(r.seen[-1].second) if r.seen else None})
    result["rows"] = out_rows
    result["notes"] = notes


def main():
    import catalog
    things = catalog.things(paths.WIKI, "VN", "vi-VN")
    by_id = {t["id"]: t for t in things}
    for f in sys.argv[1:]:
        result = json.load(open(f, encoding="utf-8"))
        if result.get("status") != "OK" or not isinstance((result.get("strips") or [None])[0], dict):
            print(os.path.basename(f), "nothing to derive (read before strips were kept)")
            continue
        derive(result, by_id)
        with open(f, "w", encoding="utf-8") as handle:
            json.dump(result, handle, ensure_ascii=False, indent=1)
        bound = sum(1 for r in result["rows"] if r.get("heroId"))
        print(os.path.basename(f), f"{bound}/10 bound", "; ".join(result["notes"])[:140])


if __name__ == "__main__":
    main()
