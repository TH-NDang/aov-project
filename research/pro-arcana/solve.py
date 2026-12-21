"""Find which arcana a Pro page holds from what Chuẩn bị shows of it.

Chuẩn bị shows each slot of the page as an icon (color, tier numeral, look-alike symbol) with a count, and while its
level ring is held, the panel "Đặc tính cơ bản Ngọc" with the stats of the whole page summed. Kinds that share an icon
differ in their stats, so the slots' kinds are the ones whose counted stats add up to the panel.

Input, one page per JSON object (a list of them, or {"pages": [...]}):
    {"id": "pro-001-1", "level": 70,
     "slots": [{"color": "RED", "tier": 2, "count": 5, "symbol": "crown"}, ...],   # symbol is optional
     "stats": {"physical-attack": 6, "critical-chance": 3.5, ...}}
Output: the pages with "status" (unique / ambiguous / none) and "solutions", best first.
"""

import argparse
import json
from pathlib import Path
import sys

from arcana import PERCENT, VI_STATS, fmt, group_label, load

# The panel writes one decimal; a figure shown whole may be the game's rounding of one that is not.
DECIMAL_TOLERANCE = 0.051
WHOLE_TOLERANCE = 0.51


def tolerance(shown):
    return DECIMAL_TOLERANCE if round(shown, 2) != int(shown) else WHOLE_TOLERANCE


def totals(choice):
    """The page's summed stats for [(arcana, count), ...]."""
    result = {}
    for arcana, count in choice:
        for key, value in arcana.stats.items():
            result[key] = round(result.get(key, 0.0) + value * count, 4)
    return result


def mismatch(computed, shown):
    """How far the computed sums are from the panel: (stats off, total distance). Zero stats off is a match."""
    off, distance = 0, 0.0
    for key in set(computed) | set(shown):
        a, b = computed.get(key, 0.0), shown.get(key, 0.0)
        gap = abs(a - b)
        if gap > (tolerance(b) if key in shown else 0.001):
            off += 1
        distance += gap / max(1.0, abs(b), abs(a))
    return off, round(distance, 6)


def candidates(slot, catalog):
    return [a for a in catalog.values()
            if a.color == slot["color"] and a.tier == slot["tier"]
            and (not slot.get("symbol") or a.symbol == slot["symbol"])]


def check(page):
    """Problems of the page itself, before any solving: counts per color, the level against the slots."""
    problems = []
    per_color = {}
    for slot in page["slots"]:
        per_color[slot["color"]] = per_color.get(slot["color"], 0) + slot["count"]
    problems += [f"{color}: {count} viên (tối đa 10)" for color, count in per_color.items() if count > 10]
    level = page.get("level")
    if level is not None:
        total = sum(slot["tier"] * slot["count"] for slot in page["slots"])
        if total != level:
            problems.append(f"cấp ngọc {level} khác tổng bậc × số lượng {total}")
    return problems


def search(slots, pools, shown, relaxed=False):
    """Every page the slots can hold whose sums fit the panel, by depth-first search.

    Stats only add up, so a partial page already past a figure of the panel (or, unless [relaxed], holding a stat the
    panel does not show) cannot become one. [relaxed] lets stats the panel misses through, for a line OCR lost.
    """
    order = sorted(range(len(slots)), key=lambda i: len(pools[i]))
    limit = {key: value + tolerance(value) for key, value in shown.items()}
    picked = [None] * len(slots)
    results, seen = [], set()

    def visit(depth, sums, used):
        if depth == len(order):
            choice = [(picked[i], slots[i]["count"]) for i in range(len(slots))]
            # Two slots alike (same color, tier, count) swapped are the same page.
            key = frozenset((a.icon, count) for a, count in choice)
            if key not in seen:
                seen.add(key)
                results.append(choice)
            return
        i = order[depth]
        count = slots[i]["count"]
        for arcana in pools[i]:
            # The game merges arcana of one kind and tier into one slot: two slots never hold the same arcana.
            if arcana.icon in used:
                continue
            after = dict(sums)
            fits = True
            for key, value in arcana.stats.items():
                after[key] = after.get(key, 0.0) + value * count
                if key in limit:
                    fits = after[key] <= limit[key]
                else:
                    fits = relaxed
                if not fits:
                    break
            if fits:
                picked[i] = arcana
                visit(depth + 1, after, used | {arcana.icon})
        picked[i] = None

    visit(0, {}, frozenset())
    return results


def solve(page, catalog=None, keep=5):
    catalog = catalog or load()
    slots = page["slots"]
    shown = {key: float(value) for key, value in page["stats"].items()}
    pools = [candidates(slot, catalog) for slot in slots]
    found = [(*mismatch(totals(choice), shown), choice) for choice in search(slots, pools, shown)]
    exact = [item for item in found if item[0] == 0]
    if not exact:
        found = [(*mismatch(totals(choice), shown), choice) for choice in search(slots, pools, shown, relaxed=True)]
    found.sort(key=lambda item: (item[0], item[1]))
    status = "unique" if len(exact) == 1 else "ambiguous" if exact else "none"
    best = exact if exact else found[:keep]
    return {
        **page,
        "status": status,
        "problems": check(page),
        "solutions": [
            {"statsOff": off, "distance": distance,
             "arcana": [{"icon": a.icon, "kind": a.kind, "tier": a.tier, "color": a.color, "symbol": a.symbol,
                         "group": group_label(a.color, a.symbol), "name": a.vi_name, "tw": a.tw_name,
                         "count": count} for a, count in choice],
             "totals": totals(choice)}
            for off, distance, choice in best[:keep]
        ],
    }


def describe(result):
    lines = [f"{result.get('id', '?')}: {result['status']}" + (f" ({'; '.join(result['problems'])})" if result["problems"] else "")]
    for solution in result["solutions"]:
        head = "  =" if solution["statsOff"] == 0 else f"  ~{solution['statsOff']} lệch"
        lines.append(head + " " + ", ".join(f"{a['name']} ×{a['count']}" for a in solution["arcana"]))
    return "\n".join(lines)


def pages_of(data):
    if isinstance(data, dict) and "pages" in data:
        return data["pages"]
    return data if isinstance(data, list) else [data]


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("input", type=Path, help="JSON page(s) to solve")
    parser.add_argument("--json", action="store_true", help="print results as JSON")
    args = parser.parse_args(argv)
    catalog = load()
    results = [solve(page, catalog) for page in pages_of(json.loads(args.input.read_text(encoding="utf-8")))]
    if args.json:
        json.dump(results, sys.stdout, ensure_ascii=False, indent=2)
        print()
    else:
        for result in results:
            print(describe(result))
    return 0 if all(r["status"] == "unique" for r in results) else 1


if __name__ == "__main__":
    sys.exit(main())
