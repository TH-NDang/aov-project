"""Ban and pick of a game, read from the draft screen of its broadcast on the key frames before the game.

Every broadcast seen (Vietnam, Thailand, Taiwan) draws the draft along the bottom of the picture: a row of banned
heroes, grey, above a row of pick cards with the player's name under each card, blue team on the left. The image
reader finds the heroes (bans by their grey portrait cut, picks by their icon on the card's art) and reads the names.

- Bans fill their row from the outer edge inward, so their order is their place: the blue team's from the left, the
  red team's from the right.
- Picks fill their team's cards from the outer edge in pick order while the draft runs; only at its end are the cards
  put in lane order. A pick's turn is the card it first shows on; the two picks of a double pick take the card order.
- A hero shown on a card and then replaced there by another was hovered and given up.
- The turn order is the game's own, the same in every broadcast: TURNS.

A card whose hero the reader does not find stays empty; the caller fills it from the heroes the game is known to have.
"""

from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import dataclass, field

import os

import numpy as np

TURNS = [("BAN", "BLUE"), ("BAN", "RED"), ("BAN", "BLUE"), ("BAN", "RED"),
         ("PICK", "BLUE"), ("PICK", "RED"), ("PICK", "RED"), ("PICK", "BLUE"), ("PICK", "BLUE"), ("PICK", "RED"),
         ("BAN", "RED"), ("BAN", "BLUE"), ("BAN", "RED"), ("BAN", "BLUE"),
         ("PICK", "RED"), ("PICK", "BLUE"), ("PICK", "BLUE"), ("PICK", "RED")]
# The draft is drawn below this share of the picture's height; the picks of earlier games, which some broadcasts show
# higher up, are left out.
BAND = 0.62
MIN_SCORE = 0.75


@dataclass
class Seen:
    hero: str
    box: tuple
    grey: bool
    score: float


@dataclass
class Hero:
    id: str
    kind: str
    side: str
    x: float
    first: float
    last: float
    frames: int = 0


@dataclass
class Draft:
    turns: list[dict] = field(default_factory=list)
    startSecond: float | None = None
    lockedSecond: float | None = None
    cards: list[dict] = field(default_factory=list)
    grids: dict = field(default_factory=dict)
    notes: list[str] = field(default_factory=list)


def finds(matcher, frame) -> list[Seen]:
    """Heroes the reader finds in the draft band of one frame."""
    h = frame.shape[0]
    top = int(h * BAND)
    out = []
    for f in matcher.read(frame[top:]):
        x, y, w, hh = f.box
        if f.kind == "hero" and f.score >= MIN_SCORE:
            out.append(Seen(f.id, (x, y + top, w, hh), bool(getattr(f, "grey", False)), f.score))
    return out


def rows_of(seen: list[Seen]) -> tuple[float, float] | None:
    """Centre heights of the ban row and the pick row, split at the widest gap between box centres."""
    ys = sorted(s.box[1] + s.box[3] / 2 for s in seen)
    if len(ys) < 4:
        return None
    gaps = [(ys[i + 1] - ys[i], i) for i in range(len(ys) - 1)]
    gap, i = max(gaps)
    if gap < 20:
        return None
    return float(np.median(ys[:i + 1])), float(np.median(ys[i + 1:]))


def _grid(xs: list[float], side: str, places: int) -> tuple[float, float] | None:
    """The card places of one team as (outer centre, step towards the middle), fitted to where its heroes were seen.
    The outer card is always filled (it takes the first pick), so the outermost group of sightings is place one."""
    groups: list[list[float]] = []
    for x in sorted(xs):
        if groups and x - groups[-1][-1] <= 40:
            groups[-1].append(x)
        else:
            groups.append([x])
    centres = sorted((float(np.median(g)) for g in groups if len(g) >= 2), reverse=side == "RED")
    if len(centres) < 2:
        return None
    gaps = sorted(abs(b - a) for a, b in zip(centres, centres[1:]))
    step = gaps[0]
    # Fit the step to every group, as some places may never have been seen.
    for _ in range(3):
        ks = [max(1, round(abs(c - centres[0]) / step)) for c in centres[1:]]
        step = float(np.median([abs(c - centres[0]) / k for c, k in zip(centres[1:], ks)]))
    if max(round(abs(c - centres[0]) / step) for c in centres) >= places:
        return None
    return centres[0], step if side == "BLUE" else -step


def read(frames: list[tuple[float, list[Seen]]], width: int) -> Draft:
    """frames: (video second, heroes found) in time order, from before the draft to after its lock.

    The draft frames are those that show the draft rows of the richest frame, at their sizes: grey heroes in the ban
    row (one shown in colour while it is being chosen), heroes in the pick row. A frame with several coloured heroes in
    the ban row is another picture of the draft (some broadcasts show a small one in between) and is left out.

    Bans keep their places, filled from the team's outer edge inward, so their order is their place on the last frames.
    Picks fill their team's cards from the outer edge in pick order during the draft, and only at its end are put in
    lane order. So a pick's turn is the card it first shows on, and its second the frame it first shows on. A hero first
    seen once the cards were put in lane order takes the card left free (its order against the other late one is a
    guess, and noted)."""
    d = Draft()
    rich = [(t, s) for t, s in frames if len(s) >= 6]
    if not rich:
        d.notes.append("no draft screen found")
        return d
    best = max(rich, key=lambda r: (sum(x.grey for x in r[1]), len(r[1])))
    rows = rows_of(best[1])
    if rows is None:
        d.notes.append("draft rows not told apart")
        return d
    ban_y, pick_y = rows
    reach = (pick_y - ban_y) / 2

    def row_of(s):
        cy = s.box[1] + s.box[3] / 2
        if abs(cy - ban_y) < reach * 0.8:
            return "BAN"
        if abs(cy - pick_y) < reach * 1.2:
            return "PICK"
        return None

    sizes = {k: float(np.median([s.box[2] for s in best[1] if row_of(s) == k] or [0])) for k in ("BAN", "PICK")}
    accepted: list[tuple[float, list[tuple[Seen, str, str]]]] = []
    for t, seen in frames:
        keep = []
        coloured_bans = 0
        for s in seen:
            kind = row_of(s)
            if kind is None or not 0.6 * sizes[kind] <= s.box[2] <= 1.7 * sizes[kind]:
                continue
            side = "BLUE" if s.box[0] + s.box[2] / 2 < width / 2 else "RED"
            coloured_bans += kind == "BAN" and not s.grey
            keep.append((s, kind, side))
        if coloured_bans >= 3:
            continue
        keep = [k for k in keep if k[1] == "PICK" or k[0].grey or coloured_bans <= 1]
        if len(keep) >= 3:
            accepted.append((t, keep))
    if not accepted:
        d.notes.append("no draft frame left")
        return d
    d.startSecond = accepted[0][0]
    d.lockedSecond = accepted[-1][0]
    votes: dict[str, Counter] = defaultdict(Counter)
    shown: dict[str, list[tuple[int, float, float]]] = defaultdict(list)
    count: Counter = Counter()
    last: dict[str, float] = {}
    last_x: dict[str, float] = {}
    xs: dict[tuple[str, str], list[float]] = defaultdict(list)
    for n, (t, keep) in enumerate(accepted):
        for s, kind, side in keep:
            x = s.box[0] + s.box[2] / 2
            votes[s.hero][(kind, side)] += 1
            count[s.hero] += 1
            last[s.hero] = t
            last_x[s.hero] = x
            shown[s.hero].append((n, t, x))
            xs[(kind, side)].append(x)
    # A hero hovered on a card and then given up shows for a while before the hero locked there; when it is picked
    # later, only its last unbroken run of frames counts (a few missed frames do not break it).
    first: dict[str, float] = {}
    first_x: dict[str, list[float]] = {}
    for h, runs in shown.items():
        k = len(runs) - 1
        while k > 0 and runs[k][0] - runs[k - 1][0] <= 3:
            k -= 1
        first[h] = runs[k][1]
        first_x[h] = [x for _, _, x in runs[k:k + 2]]
    # The final draft: heroes shown at least twice and still shown near the lock (a hovered hero that was not picked
    # goes); a hero the reader missed at the end but saw often before stays.
    tail = [t for t, _ in accepted][-4:]
    final = [h for h in count if count[h] >= 2 and (last[h] >= tail[0] or count[h] >= 4)]
    kind_side = {h: votes[h].most_common(1)[0][0] for h in final}
    # A hero gone before the lock whose card another hero took right after it was hovered and given up there.
    hovered = []
    for h in final:
        if last[h] >= tail[0]:
            continue
        reach_x = 0.5 * sizes[kind_side[h][0]]
        if any(g != h and kind_side[g] == kind_side[h] and last[g] >= tail[0] and last[h] < first[g] <= last[h] + 20
               and abs(first_x[g][0] - last_x[h]) < reach_x for g in final):
            hovered.append(h)
    if hovered:
        final = [h for h in final if h not in hovered]
        d.notes.append(f"{len(hovered)} heroes hovered and given up for the hero locked on their card")
    if os.environ.get("DRAFT_DEBUG"):
        for h in sorted(final, key=lambda h: first[h]):
            print("   ", h[:8], kind_side[h], "first", first[h], "x", [round(x) for x in first_x[h]], "last", last[h],
                  "count", count[h])
    placed: dict[tuple[str, str], dict[int, str]] = defaultdict(dict)
    for side in ("BLUE", "RED"):
        bans = sorted([h for h in final if kind_side[h] == ("BAN", side)], key=lambda h: last_x[h],
                      reverse=side == "RED")
        if len(bans) > 4:
            d.notes.append(f"BAN {side}: {len(bans)} heroes seen in the ban row, the 4 most seen kept")
            keep4 = set(sorted(bans, key=lambda h: -count[h])[:4])
            bans = [h for h in bans if h in keep4]
        placed[("BAN", side)] = dict(enumerate(bans))
        grid = _grid(xs[("PICK", side)], side, 5)
        picks = sorted([h for h in final if kind_side[h] == ("PICK", side)], key=lambda h: first[h])
        if grid is None:
            d.notes.append(f"PICK {side}: cards not placed, order by first frame")
            placed[("PICK", side)] = dict(enumerate(picks[:5]))
            continue
        c0, step = grid
        d.grids[side] = (c0, step)
        late = []
        for h in picks:
            k = int(round((float(np.median(first_x[h])) - c0) / step))
            if 0 <= k < 5 and k not in placed[("PICK", side)]:
                placed[("PICK", side)][k] = h
            else:
                late.append(h)
        # Heroes first seen once the cards were reordered are the last picks: they take the last free cards.
        free = sorted((k for k in range(5) if k not in placed[("PICK", side)]), reverse=True)
        for h, k in zip(sorted(late, key=lambda h: -first[h]), free):
            placed[("PICK", side)][k] = h
        if late:
            d.notes.append(f"PICK {side}: {len(late)} heroes first seen on a card already taken, put on the cards"
                           f" left free")
    for side in ("BLUE", "RED"):
        for kind, want in (("BAN", 4), ("PICK", 5)):
            got = placed[(kind, side)]
            if len(got) < want:
                d.notes.append(f"{kind} {side}: {len(got)} of {want} read")
    # A ban is grey on its place from the moment it locks, but the reader sees grey heroes now and then only; its
    # second is the first frame showing it on its last place (bans are not hovered elsewhere first).
    for h in final:
        if kind_side[h][0] == "BAN":
            on_place = [t for _, t, x in shown[h] if abs(x - last_x[h]) < 0.5 * sizes["BAN"]]
            if on_place:
                first[h] = min(on_place)
    nth: Counter = Counter()
    for order, (kind, side) in enumerate(TURNS, start=1):
        k = nth[(kind, side)]
        nth[(kind, side)] += 1
        h = placed[(kind, side)].get(k)
        d.turns.append({"order": order, "kind": kind, "side": side, "hero": h,
                        "atSecond": round(first[h]) if h else None})
    dropped = drop_out_of_order(d.turns)
    if dropped:
        d.notes.append(f"{dropped} turn seconds out of turn order left out")
    # The cards at the lock, five a team at the fitted places, in lane order on the broadcasts seen; a card whose hero
    # was not found keeps its place with no hero.
    end_picks = [(s, side) for t, keep in accepted[-3:] for s, kind, side in keep if kind == "PICK"]
    for side in ("BLUE", "RED"):
        if side not in d.grids:
            continue
        c0, step = d.grids[side]
        mine = [(s, sd) for s, sd in end_picks if sd == side]
        boxes = [s.box for s, _ in mine]
        typical = [float(np.median([b[1] for b in boxes])) if boxes else pick_y - sizes["PICK"] / 2,
                   float(np.median([b[3] for b in boxes])) if boxes else sizes["PICK"]]
        for k in range(5):
            x = c0 + k * step
            near = [s for s, _ in mine if abs(s.box[0] + s.box[2] / 2 - x) < abs(step) / 2]
            hero = Counter(s.hero for s in near).most_common(1)[0][0] if near else None
            d.cards.append({"hero": hero, "side": side, "place": k, "x": round(x),
                            "box": [round(x - typical[1] / 2), round(typical[0]), round(typical[1]),
                                    round(typical[1])]})
    d.cards.sort(key=lambda c: c["x"])
    return d


def drop_out_of_order(turns: list[dict], slack: float = 4) -> int:
    """Turns follow each other, so their seconds cannot go back. Keeps the longest run of seconds in turn order (two
    picks of one turn may show a frame apart either way, hence the slack) and clears the others; returns how many."""
    timed = [t for t in turns if t.get("atSecond") is not None]
    best: list[int] = []
    for i in range(len(timed)):
        best.append(1 + max((best[j] for j in range(i) if timed[i]["atSecond"] >= timed[j]["atSecond"] - slack),
                            default=0))
    keep, want, floor = set(), max(best, default=0), None
    for i in range(len(timed) - 1, -1, -1):
        if best[i] == want and (floor is None or timed[i]["atSecond"] <= floor + slack):
            keep.add(i)
            want -= 1
            floor = timed[i]["atSecond"]
    for i, t in enumerate(timed):
        if i not in keep:
            t["atSecond"] = None
    return len(timed) - len(keep)


def pool_of(content: dict, kind: str, side: str) -> list[str]:
    """The heroes a game's record has for one team: its bans or its picks."""
    s = next((x for x in content.get("sides") or [] if x.get("side") == side), {})
    return ([(b or {}).get("id") for b in s.get("bans") or []] if kind == "BAN"
            else [(p.get("hero") or {}).get("id") for p in s.get("participants") or []])


def agreeing(turns: list[dict], content: dict) -> int:
    """Turns whose hero the game's record has for that team and kind."""
    return sum(1 for t in turns if t.get("hero") and t["hero"] in pool_of(content, t["kind"], t["side"]))


def agree(turns: list[dict], content: dict) -> list[str]:
    """Holds the turns to the game's record (heroes and bans known from Liquipedia): a hero the record does not have
    for that team and kind is a misreading and the turn is left empty; a team with one turn of a kind left empty and
    one hero of that kind left over gets it, with no second. Returns notes."""
    notes = []
    for t in turns:
        if t.get("hero") and t["hero"] not in pool_of(content, t["kind"], t["side"]):
            notes.append(f"turn {t['order']}: hero not among the {t['kind'].lower()}s of {t['side']} in the record,"
                         f" left empty")
            t["hero"] = None
            t["atSecond"] = None
    for kind in ("BAN", "PICK"):
        for side in ("BLUE", "RED"):
            mine = [t for t in turns if t["kind"] == kind and t["side"] == side]
            empty = [t for t in mine if t.get("hero") is None]
            left = [h for h in pool_of(content, kind, side) if h and h not in {t.get("hero") for t in mine}]
            if len(empty) == 1 and len(left) == 1:
                empty[0]["hero"] = left[0]
                empty[0]["atSecond"] = None
                empty[0]["filled"] = True
                notes.append(f"turn {empty[0]['order']}: the one {kind.lower()} of {side} left, second unknown")
    return notes


def _plain(text: str) -> str:
    import unicodedata
    text = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    return "".join(c for c in text if c.isalnum() and unicodedata.category(c) != "Mn")


def match_name(text: str, people: list[dict]) -> tuple[dict | None, float]:
    """The player of the list whose name (or alias) the text is, with how sure: names are compared without marks,
    case or spaces; a text cut short by the card matches the start of a longer name."""
    from difflib import SequenceMatcher
    got = _plain(text)
    if len(got) < 2:
        return None, 0.0
    scored = []
    for p in people:
        best = 0.0
        for name in [p["name"], *p.get("names", [])]:
            want = _plain(name or "")
            if not want:
                continue
            score = SequenceMatcher(None, got, want, autojunk=False).ratio()
            if len(got) >= 3 and want.startswith(got) and len(got) >= 0.6 * len(want):
                score = max(score, 0.9)
            best = max(best, score)
        scored.append((best, p))
    scored.sort(key=lambda s: -s[0])
    if not scored or scored[0][0] < 0.75:
        return None, scored[0][0] if scored else 0.0
    if len(scored) > 1 and scored[1][0] > scored[0][0] - 0.1:
        return None, scored[0][0]
    return scored[0][1], scored[0][0]


def card_names(frame, cards: list[dict], text_reader, people: list[dict]) -> list[dict]:
    """The player name under each pick card of a draft frame: OCR of the band below the cards, each line given to the
    card it stands under. people: [{id, name, names}] of the two teams. Returns the cards with text, playerId, score."""
    import cv2
    if not cards:
        return cards
    bottoms = [c["box"][1] + c["box"][3] for c in cards]
    tops = [c["box"][1] for c in cards]
    y0 = int(min(np.median(bottoms), frame.shape[0] - 60) - 0.25 * (np.median(bottoms) - np.median(tops)))
    band = frame[max(0, y0):]
    scale = 1.5
    band = cv2.resize(band, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    lines = text_reader.lines(band)
    out = [dict(c) for c in cards]
    for line in lines:
        x = (line.box[0] + line.box[2] / 2) / scale
        near = min(out, key=lambda c: abs(c["x"] - x))
        if abs(near["x"] - x) > 120:
            continue
        p, score = match_name(line.text, people)
        if p and score > near.get("score", 0):
            near.update(text=line.text, playerId=p["id"], score=round(score, 2))
        elif "text" not in near:
            near["text"] = line.text
    return out
