"""The items each player built over one game, read from the broadcast's player panel on frames of the game.

1. The panel's item strips are found once per game from item icons the image reader finds on a few frames (`grid`).
2. Each strip is bound to a hero of the game: by the hero icons found beside it, then, for strips left over, by the
   lane order the bound strips show.
3. Every frame, each strip is read slot by slot (`slots.SlotReader`). A strip counts only when every slot is clearly an
   item or clearly empty: a dead player's grey row, a replay or an advert over the panel make it unobserved.
4. An item is held from the first of two observations in a row that show it to the last such pair; single readings
   are noise. Tier 2 and 3 items become the steps of the build, with what went into them, what they replaced and
   whether they were sold, by the rules of `build` in the competition spec.
"""

from __future__ import annotations

from collections import Counter
from itertools import permutations
from dataclasses import dataclass, field

import numpy as np

import grid

ITEM = 0.62
ITEM_MARGIN = 0.12
# Two drawings alike can keep the margin small on every frame: a slot that leads by this much leans to its item.
LEANING = 0.04
# A lean counts within so many observations in a row that all show the item: fewer when one of them is sure.
AGREED, AGREED_UNSURE = 3, 5
EMPTY = 0.05
EMPTY_TEXTURE = 30.0
# No icon is this flat, whatever it may look like.
FLAT = 20.0
LANES = ["TOP", "JUNGLE", "MID", "DRAGON", "SUPPORT"]
PROTECTIVE = {"giap-ho-menh"}
PROTECTIVE_ON_PHYSICAL = {"qua-cau-bang-suong"}


@dataclass
class Observation:
    second: float
    items: list[str]
    unknown: int = 0
    leaning: list[str] = field(default_factory=list)


@dataclass
class Row:
    strip: grid.Strip
    hero: str | None = None
    side: str | None = None
    lane: str | None = None
    seen: list[Observation] = field(default_factory=list)
    unseen: int = 0


def read_rows(frame: np.ndarray, rows: list[Row], reader) -> list[tuple[list[str], int, list[str]] | None]:
    """What every row shows on one frame: the items read for sure, how many slots could not be read (a level-up
    mark or a flash over them) and the items such slots lean to. None for a row that cannot be read: most of it unclear (a dead player's grey row, a
    replay or an advert over the panel), or nothing at all where items were before (another overlay)."""
    boxes = [b for r in rows for b in r.strip.boxes()]
    readings = reader.read(frame, boxes)
    out = []
    for k, r in enumerate(rows):
        items, unclear, leaning = [], 0, []
        accept = ITEM if r.strip.side >= 29 else ITEM - 0.04
        for (x, y, side), (iid, score, margin) in zip(r.strip.boxes(), readings[k * 6:(k + 1) * 6]):
            crop = frame[int(y + side * 0.2):int(y + side * 0.8), int(x + side * 0.2):int(x + side * 0.8)]
            # How much the crop varies within each colour: an empty slot is flat, whatever colour its panel has.
            texture = float(np.sqrt(crop.reshape(-1, 3).var(axis=0).mean()))
            if texture <= FLAT or (score <= EMPTY and texture <= EMPTY_TEXTURE) or (score <= 0.25 and texture <= 22):
                continue
            if score >= accept and margin >= ITEM_MARGIN:
                items.append(iid)
                continue
            unclear += 1
            if score >= accept and margin >= LEANING:
                leaning.append(iid)
        had = any(x.items for x in r.seen)
        if unclear >= 3 or (had and not items):
            out.append(None)
        else:
            out.append((items, unclear, leaning))
    if sum(1 for o in out if o is None) >= 6:
        return [None] * len(rows)
    return out


def _columns(rows: list[Row]) -> list[list[Row]]:
    """Rows grouped by panel column (left to right), each from top to bottom."""
    cols: list[list[Row]] = []
    for r in sorted(rows, key=lambda r: r.strip.x0):
        if cols and abs(r.strip.x0 - cols[-1][0].strip.x0) <= r.strip.side:
            cols[-1].append(r)
        else:
            cols.append([r])
    return [sorted(c, key=lambda r: r.strip.y) for c in cols]


SEEN_IN_ORDER = 3
# A head another row shows this many times as often is that row's: seen here it was taken for the one that stands here.
ELSEWHERE = 3


def _placed(col: list[Row], side: str, by_hero: dict, most: dict) -> tuple[int, int]:
    """How many rows of a column have the head seen most beside them at its own lane's place, and how many elsewhere.
    most: how often the row that saw a head most saw it."""
    own = other = 0
    for i, r in enumerate(col):
        heads = {h: n for h, n in r.strip.heroes.items() if n * ELSEWHERE > most[h]}
        top = sorted(heads.items(), key=lambda x: -x[1])[:2]
        if not top or (len(top) == 2 and top[0][1] == top[1][1]):
            continue
        p = by_hero.get(top[0][0])
        if p and p["side"] == side and p["lane"] in LANES and LANES.index(p["lane"]) == i:
            own += 1
        else:
            other += 1
    return own, other


def bind(rows: list[Row], participants: list[dict]) -> list[str]:
    """Gives every row its hero, side and lane. participants: {side, lane, heroId}. Returns notes on what was guessed.

    A column of the panel is one team: the side whose heroes were seen most beside its rows. Within a column the rows
    take the heroes of that side that were seen beside them, as one assignment (a hero once, the most votes in all).
    When the panel orders a team by lane (the rows bound by picture sit at their lane's place, at least two of them),
    the rows left take the heroes left by lane. Heads seen too seldom to bind a row on their own can show that order
    together: every one of them at its lane's place, on three rows or more of the panel and on this team too."""
    notes = []
    by_hero = {p["heroId"]: p for p in participants}
    cols = _columns(rows)

    def votes(col, side):
        return sum(n for r in col for h, n in r.strip.heroes.items() if h in by_hero and by_hero[h]["side"] == side)

    sides = sorted({p["side"] for p in participants})
    if len(cols) == 2 and len(sides) == 2:
        a, b = sides
        straight = votes(cols[0], a) + votes(cols[1], b)
        crossed = votes(cols[0], b) + votes(cols[1], a)
        col_sides = [a, b] if straight >= crossed else [b, a]
        if straight == crossed:
            notes.append("no hero seen to tell the panel's columns apart")
            return notes
    else:
        col_sides = [max(sides, key=lambda s: votes(c, s)) for c in cols]
        notes.append(f"panel has {len(cols)} columns")
    most = {h: max(r.strip.heroes.get(h, 0) for r in rows) for r in rows for h in r.strip.heroes}
    placed = [_placed(col, side, by_hero, most) for col, side in zip(cols, col_sides)]
    by_lane = sum(own for own, _ in placed) >= SEEN_IN_ORDER and not any(other for _, other in placed)
    for col, side, (own, _) in zip(cols, col_sides, placed):
        team = [p for p in participants if p["side"] == side]
        for r in col:
            r.side = side
        best, best_score = None, -1
        slots = team + [None] * max(0, len(col) - len(team))
        for perm in permutations(slots, len(col)):
            score = sum(r.strip.heroes.get(p["heroId"], 0) for r, p in zip(col, perm) if p)
            if score > best_score:
                best, best_score = perm, score
        for r, p in zip(col, best or []):
            if not p:
                continue
            n = r.strip.heroes.get(p["heroId"], 0)
            if n >= 3 and n >= 0.5 * sum(r.strip.heroes.values()):
                r.hero = p["heroId"]
        bound = [(i, r) for i, r in enumerate(col) if r.hero]
        in_order = [LANES.index(by_hero[r.hero]["lane"]) == i if by_hero[r.hero]["lane"] in LANES else False
                    for i, r in bound]
        loose = [r for r in col if not r.hero]
        if not loose:
            continue
        taken = {r.hero for r in col if r.hero}
        free = [p for p in team if p["heroId"] not in taken]
        if len(col) == 5 and all(in_order) and (len(in_order) >= 2 or (by_lane and own)):
            for i, r in enumerate(col):
                if r.hero:
                    continue
                want = next((p for p in free if p["lane"] == LANES[i]), None)
                if want:
                    r.hero = want["heroId"]
                    free.remove(want)
                    notes.append(f"row {i + 1} of side {side} bound by lane order to {want['lane']}")
        elif len(loose) == 1 and len(free) == 1:
            loose[0].hero = free[0]["heroId"]
            notes.append(f"one row of side {side} bound as the only hero left")
        else:
            notes.append(f"{len(loose)} rows of side {side} not bound")
    for r in rows:
        if r.hero:
            r.lane = by_hero[r.hero]["lane"]
    return notes


def agreed(seen: list[Observation]) -> list[Observation]:
    """The observations with the slots that only lean to an item read as that item, where enough observations in a row
    show it: one frame may take an eye for two stars, a whole stretch of the game does not."""
    out = [Observation(o.second, list(o.items), o.unknown, list(o.leaning)) for o in seen]
    for iid in {i for o in seen for i in o.leaning}:
        shows = [iid in o.items or iid in o.leaning for o in seen]
        start = 0
        while start < len(seen):
            end = start
            while end < len(seen) and shows[end]:
                end += 1
            sure = any(iid in o.items for o in seen[start:end])
            if end - start >= (AGREED if sure else AGREED_UNSURE):
                for o in out[start:end]:
                    while iid in o.leaning:
                        o.leaning.remove(iid)
                        o.items.append(iid)
                        o.unknown = max(0, o.unknown - 1)
            start = max(end, start + 1)
    return out


def held_spans(seen: list[Observation]) -> dict[str, list[tuple[int, int]]]:
    """For every item, the runs of observations (first index, last index) it was held. A reading counts when the
    nearest other reading that says anything about the item agrees, or when it is the last observation; an
    observation with unclear slots says nothing about the items it lacks. Runs only unclear readings or at most two
    missed readings apart are one run."""
    counts = [Counter(o.items) for o in seen]
    ids = set().union(*counts) if counts else set()
    last = len(seen) - 1
    out = {}
    for iid in ids:
        state = [1 if c[iid] > 0 else (0 if o.unknown == 0 else None) for c, o in zip(counts, seen)]
        known = [i for i, s in enumerate(state) if s is not None]
        good = []
        for n, i in enumerate(known):
            if state[i] != 1:
                continue
            before = state[known[n - 1]] if n > 0 else None
            after = state[known[n + 1]] if n + 1 < len(known) else None
            if before == 1 or after == 1 or i == last or n + 1 == len(known):
                good.append(i)
        runs = []
        for i in good:
            absent = [j for j in known if runs and runs[-1][1] < j < i and state[j] == 0]
            if runs and len(absent) <= 2:
                runs[-1] = (runs[-1][0], i)
            else:
                runs.append((i, i))
        if runs:
            out[iid] = runs
    return out


STARTER_SECONDS = 150
# Items that an emblem puts in a slot at the start of the game, by code, and the second nobody buys them before.
GIVEN_UNTIL = {"qua-cau-bang-suong": 400}
REBUY_GAP = 45


def steps_of(seen: list[Observation], catalog: dict, physical: bool, end_items: list[str] | None = None,
             end_complete: bool = False) -> tuple[list[dict], list[str]]:
    """The build steps of one row by the rules of `build`. catalog: id -> {name, tier, components, code}.

    end_items are the tier 2-3 items of the end screen, which can show what was bought after the last observation;
    end_complete says the end screen named all six slots, so an item missing from it is gone."""
    notes = []
    seen = agreed(seen)
    spans = held_spans(seen)
    last = len(seen) - 1
    held_at_end = {i for i, runs in spans.items() if runs[-1][1] == last}
    steps = []
    starters = set()
    for iid, runs in sorted(spans.items(), key=lambda kv: (kv[1][0][0], kv[0])):
        thing = catalog.get(iid)
        if not thing or thing.get("tier") not in (2, 3):
            continue
        a = runs[0][0]
        if thing["tier"] == 3 and seen[a].second < GIVEN_UNTIL.get(thing.get("code"), STARTER_SECONDS):
            # A starting item drawn like a tier 3 item (the jungle orb), or one an emblem gave: no step.
            notes.append(f"{thing['name']} from {round(seen[a].second)}s is a starting item lookalike")
            held_at_end.discard(iid)
            starters.add(iid)
            continue
        # An item gone for a while and held again was bought again (boots swapped back and forth): one step a run.
        kept = [runs[0]]
        for run in runs[1:]:
            if seen[run[0]].second - seen[kept[-1][1]].second >= REBUY_GAP:
                kept.append(run)
            else:
                kept[-1] = (kept[-1][0], run[1])
        for a, b in kept:
            frm = []
            for c in thing.get("components") or []:
                if c in frm:
                    continue
                for ca, cb in spans.get(c, []):
                    if ca < a and a - 2 <= cb < a:
                        frm.append(c)
                        break
            steps.append({"item": iid, "start": a, "end": b, "from": frm[:3], "replaces": [],
                          "atSeconds": round(seen[a].second)})
    steps.sort(key=lambda s: (s["start"], s["item"]))
    by_item = {s["item"]: s for s in steps}
    for s in steps:
        if s["item"] in held_at_end and s["end"] == last:
            continue
        gone = s["end"]
        later = [t for t in steps if t is not s and gone < t["start"] <= gone + 2]
        if any(s["item"] in t["from"] for t in later):
            continue
        upgrade = next((t for t in later if s["item"] in (catalog[t["item"]].get("components") or [])
                        and len(t["from"]) < 3), None)
        if upgrade:
            upgrade["from"].append(s["item"])
            continue
        swap = next((t for t in later if len(t["replaces"]) < 2), None)
        if swap:
            swap["replaces"].append(s["item"])
        else:
            s["sold"] = True
    if end_items:
        new = [i for i in end_items if i not in held_at_end and i not in starters and i in catalog]
        gone = sorted([by_item[i] for i in held_at_end if i in by_item and i not in end_items],
                      key=lambda s: -catalog[s["item"]]["tier"])
        held = len([i for i in held_at_end if i in by_item])
        for iid in new:
            if iid in by_item:
                # Bought again after it left: no second step; it is held at the end.
                held_at_end.add(iid)
                by_item[iid].pop("sold", None)
                notes.append(f"{catalog[iid]['name']} again on the end screen")
                continue
            step = {"item": iid, "start": last + 1, "end": last + 1, "from": [], "replaces": [], "atSeconds": None}
            comps = catalog[iid].get("components") or []
            for g in list(gone):
                if g["item"] in comps and len(step["from"]) < 3:
                    step["from"].append(g["item"])
                    gone.remove(g)
                    held -= 1
            steps.append(step)
            by_item[iid] = step
            held += 1
            notes.append(f"{catalog[iid]['name']} only on the end screen")
        for g in list(gone):
            if not end_complete and held <= 6:
                break
            swap = next((t for t in steps if t["start"] == last + 1 and len(t["replaces"]) < 2), None)
            if swap:
                swap["replaces"].append(g["item"])
            else:
                g["sold"] = True
            held -= 1
            notes.append(f"{catalog[g['item']]['name']} not on the end screen")
    out = []
    for s in steps[:24]:
        code = catalog[s["item"]].get("code")
        role = "PROTECTIVE" if code in PROTECTIVE or (physical and code in PROTECTIVE_ON_PHYSICAL) else "CORE"
        step = {"item": s["item"], "role": role, "atSeconds": s["atSeconds"]}
        if s["from"]:
            step["from"] = s["from"]
        if s["replaces"]:
            step["replaces"] = s["replaces"]
        if s.get("sold"):
            step["sold"] = True
        out.append(step)
    if len(steps) > 24:
        notes.append(f"{len(steps) - 24} steps past the limit of 24 left out")
    return out, notes
