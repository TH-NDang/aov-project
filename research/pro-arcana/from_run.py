"""Solve the arcana of every Pro combo of a collector run (aov-mobile-collector v0.13.63 or later).

The run folder holds pro-progress.json, whose heroes keep under "arcana" what the phone read of the panel
"Đặc tính cơ bản Ngọc" for each combo, and <hero>/<hero>-<n>-ngoc.png, the screen taken while the ring was held. The
slots' colors and tiers are read from that picture (read_row), their counts from the phone's reading of the row; a
count or tier not read is tried with every value the page's level allows.

    python research/pro-arcana/from_run.py <run folder> [--catalog arcana-catalog.json] [--out arcana-solved.json]

--catalog: the Wiki's arcana as JSON ([{code, color, tier, stats: [{key, value}]}, ...]), to name each arcana by its
Wiki code as the build import (build-manifest.json) wants it.
--tier3: also give each solution as tier III of the same kinds ("page"). A Pro page is shown with the arcana the
capturing account owns, so a kind the account has only at tier II appears as tier II; the Pro player's page holds it at
tier III. Two slots of one kind (tier II and tier III) become one.
"""

import argparse
from itertools import combinations, product
import json
from pathlib import Path
import re
import sys

from arcana import load
import read_row
import solve

MAX_OPTIONS = 400


def page_options(found, level):
    """Every way to fill the counts and tiers not read, within the game's rules and the page's level."""
    gaps = [(i, field) for i, slot in enumerate(found) for field in ("count", "tier") if slot.get(field) is None]
    ranges = [range(1, 11) if field == "count" else range(1, 4) for _, field in gaps]
    options = []
    for values in product(*ranges):
        slots = [dict(slot) for slot in found]
        for (i, field), value in zip(gaps, values):
            slots[i][field] = value
        per_color = {}
        for slot in slots:
            per_color[slot["color"]] = per_color.get(slot["color"], 0) + slot["count"]
        if any(total > 10 for total in per_color.values()):
            continue
        if level is not None and sum(s["tier"] * s["count"] for s in slots) != level:
            continue
        options.append(slots)
        if len(options) >= MAX_OPTIONS:
            break
    return options


def wiki_codes(catalog_path):
    """(color, tier, stats) -> Wiki code, from the Wiki's own arcana list."""
    if not catalog_path:
        return None
    data = json.loads(Path(catalog_path).read_text(encoding="utf-8"))
    entries = data.get("items", data) if isinstance(data, dict) else data
    return [(e["code"], e["color"], int(e["tier"]), {s["key"]: float(s["value"]) for s in e.get("stats", [])}) for e in entries]


def code_for(arcana, codes):
    if not codes:
        return None
    for code, color, tier, stats in codes:
        if color == arcana["color"] and tier == arcana["tier"] and set(stats) == set(arcana["stats"]) and all(
                abs(stats[k] - arcana["stats"][k]) < 0.051 for k in stats):
            return code
    return None


def figures(lines):
    """Every number the phone read on the panel, in any of its readings ("+26,4", "+763,.6", "+4%")."""
    found = set()
    for line in lines or []:
        for token in re.findall(r"\+\s*[0-9][0-9.,]*", line):
            digits = re.sub(r"[.,]+", ".", token.lstrip("+ ").rstrip(".,"))
            try:
                found.add(round(float(digits), 1))
            except ValueError:
                pass
    return found


def exact_solutions(found, level, stats, catalog):
    results = []
    for slots in page_options(found, level):
        page = {"level": level, "slots": [{k: s[k] for k in ("color", "tier", "count")} for s in slots], "stats": stats}
        result = solve.solve(page, catalog)
        if result["status"] != "none":
            results.append(result)
    return {frozenset((a["icon"], a["count"]) for a in sol["arcana"]): sol
            for result in results for sol in result["solutions"]}


def at_tier3(solution, catalog, codes):
    """The solution's kinds at tier III, one entry per kind, counts added up."""
    page = {}
    for arcana in solution["arcana"]:
        kind = catalog[arcana["icon"]].kind
        entry = page.setdefault(kind, {"icon": 40000 + kind, "count": 0, "from": []})
        entry["count"] += arcana["count"]
        entry["from"].append(arcana["name"])
    out = []
    for kind, entry in sorted(page.items()):
        top = catalog[entry["icon"]]
        named = {"icon": top.icon, "name": top.vi_name, "color": top.color, "tier": 3, "count": entry["count"],
                 "stats": top.stats, "from": entry["from"]}
        named["code"] = code_for(named, codes)
        out.append(named)
    return out


def solve_combo(photo, reading, catalog):
    stats = {s["key"]: s["value"] for s in reading.get("stats", []) if s.get("key")}
    unknown = [s["name"] for s in reading.get("stats", []) if not s.get("key")]
    found = read_row.read(photo, reading.get("row"))
    level = reading.get("level")
    exact = exact_solutions(found, level, stats, catalog)
    corrected = {}
    if not exact:
        # One figure misread ("+264" for 26,4, "+49%" for 4%): give each stat in turn every other number the phone
        # read on the panel, and keep the pages that then add up.
        shown = figures(reading.get("lines"))
        for misread in (1, 2):
            for keys in combinations(stats, misread):
                options = [sorted(shown - {round(float(stats[k]), 1)}) for k in keys]
                for others in product(*options):
                    if misread > 1 and len(set(others)) < len(others):
                        continue
                    fixed = exact_solutions(found, level, {**stats, **dict(zip(keys, others))}, catalog)
                    if fixed:
                        exact.update(fixed)
                        corrected.update({k: {"read": stats[k], "used": v} for k, v in zip(keys, others)})
            if exact:
                break
    status = "unique" if len(exact) == 1 else "ambiguous" if exact else "none"
    entry = {"status": status, "slots": found, "level": level, "stats": stats, "unreadStats": unknown,
             "solutions": list(exact.values())[:5]}
    if corrected:
        entry["corrected"] = corrected
    return entry


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("run", type=Path)
    parser.add_argument("--catalog", type=Path)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--tier3", action="store_true")
    args = parser.parse_args(argv)
    catalog = load()
    codes = wiki_codes(args.catalog)
    progress = json.loads((args.run / "pro-progress.json").read_text(encoding="utf-8"))
    out, tally, elsewhere = [], {}, 0
    for key, hero in sorted(progress.get("heroes", {}).items()):
        # A ZIP of some goings of the run holds the whole journal but only their hero folders.
        if not (args.run / key).is_dir():
            elsewhere += 1
            continue
        for n, reading in sorted((hero.get("arcana") or {}).items(), key=lambda item: int(item[0])):
            photo = args.run / key / f"{key}-{n}-ngoc.png"
            entry = {"hero": key, "name": hero.get("hero"), "combo": int(n), "photo": str(photo.relative_to(args.run))}
            if not photo.is_file():
                entry.update(status="no-photo")
            else:
                entry.update(solve_combo(photo, reading, catalog))
                for solution in entry["solutions"]:
                    for arcana in solution["arcana"]:
                        arcana["stats"] = catalog[arcana["icon"]].stats
                        arcana["code"] = code_for(arcana, codes)
                    if args.tier3:
                        solution["page"] = at_tier3(solution, catalog, codes)
            tally[entry["status"]] = tally.get(entry["status"], 0) + 1
            out.append(entry)
            best = entry.get("solutions") or []
            names = ", ".join(f"{a['name']} ×{a['count']}" for a in best[0]["arcana"]) if best else ""
            print(f"{key} ({entry['name']}) #{n}: {entry['status']} {names}")
    target = args.out or args.run / "arcana-solved.json"
    target.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    if elsewhere:
        print(f"{elsewhere} heroes of the journal have no folder here (saved in another part of the run)")
    print(f"{tally} → {target}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
