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
BANS = 4  # bans of one team
# The draft is drawn below this share of the picture's height; the picks of earlier games, which some broadcasts show
# higher up, are left out.
BAND = 0.62
MIN_SCORE = 0.75
# The draft at its lock shows at least this many picks of a team or two. Between and after the turns, player
# cameras can show a few shapes the reader takes for grey bans, never a row of picks: the lock is the last frame
# showing them.
LOCK_PICKS = 5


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


def model_key(seen: list[Seen]) -> tuple:
    """How well a frame shows the draft, to take its rows and sizes from: grey bans in the upper row and a row of picks
    below them first. A player camera can show more shapes taken for grey bans than the bans the reader finds in the
    draft, but no row of picks under them."""
    rows = rows_of(seen)
    if rows is None:
        return (False, False, 0, len(seen))
    split = (rows[0] + rows[1]) / 2
    bans = sum(1 for s in seen if s.grey and s.box[1] + s.box[3] / 2 < split)
    picks = sum(1 for s in seen if not s.grey and s.box[1] + s.box[3] / 2 >= split)
    return (True, bans >= 1 and picks >= LOCK_PICKS, bans + picks, len(seen))


def _grid(xs: list[float], side: str, places: int) -> tuple[float, float] | None:
    """The card places of one team as (outer centre, step towards the middle), fitted to where its heroes were seen.
    The outer card is always filled (it takes the first pick), so the outermost group of sightings is place one; where
    the reader does not know the hero on it, mirrored() puts the grid right."""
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


def mirrored(grids: dict[str, tuple[float, float] | None], width: int) -> dict[str, tuple[float, float] | None]:
    """The grids of both teams once the outer card of each is where the other team's says: the cards of the two teams
    mirror each other. Without this, a team whose outer card never showed a hero the reader knows is fitted one card
    too far in, and each of its picks lands one turn early; a team whose cards cannot be fitted takes the places of the
    other one."""
    out = dict(grids)
    for side, other in (("BLUE", "RED"), ("RED", "BLUE")):
        if not grids.get(other):
            continue
        if not grids.get(side):
            out[side] = (width - grids[other][0], -grids[other][1])
            continue
        c0, step = grids[side]
        outer = width - grids[other][0]
        further_in = (c0 - outer) / step
        if further_in >= 0.6:
            out[side] = (c0 - round(further_in) * step, step)
    return out


def ban_order(bans: list[str], record: list[str | None]) -> list[str] | None:
    """The record's four bans of a team in the direction the bans read stand: most games keep them in the order they
    were made, some keep those of the right-hand team from the last to the first. None where the bans read stand in
    neither, or the record does not have four."""
    if len(record) == BANS and None not in record:
        for order in (record, record[::-1]):
            if [h for h in order if h in bans] == bans:
                return order
    return None


def ban_places(bans: list[str], record: list[str | None]) -> dict[int, str]:
    """The place of each ban read, outer edge first. A ban the reader missed leaves no gap between the others, so where
    some are missing the places come from the game's record; not when the bans read stand in another order than there."""
    order = ban_order(bans, record) if len(bans) < BANS else None
    return {order.index(h): h for h in bans} if order else dict(enumerate(bans))


def read(frames: list[tuple[float, list[Seen]]], width: int, content: dict | None = None) -> Draft:
    """frames: (video second, heroes found) in time order, from before the draft to after its lock.

    The draft frames are those that show the draft rows of the richest frame, at their sizes: grey heroes in the ban
    row (one shown in colour while it is being chosen), heroes in the pick row. A frame with several coloured heroes in
    the ban row is another picture of the draft (some broadcasts show a small one in between) and is left out.

    Bans keep their places, filled from the team's outer edge inward, so their order is their place on the last frames
    (content, the game's record, gives the places where the reader missed one).
    Picks fill their team's cards from the outer edge in pick order during the draft, and only at its end are put in
    lane order. So a pick's turn is the card it first shows on, and its second the frame it first shows on. A hero first
    seen once the cards were put in lane order takes the card left free (its order against the other late one is a
    guess, and noted)."""
    d = Draft()
    rich = [(t, s) for t, s in frames if len(s) >= 6]
    if not rich:
        d.notes.append("no draft screen found")
        return d
    best = max(rich, key=lambda r: model_key(r[1]))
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
    full = [t for t, keep in accepted if sum(kind == "PICK" for _, kind, _ in keep) >= LOCK_PICKS]
    d.lockedSecond = full[-1] if full else accepted[-1][0]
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
    grids = mirrored({side: _grid(xs[("PICK", side)], side, 5) for side in ("BLUE", "RED")}, width)
    for side in ("BLUE", "RED"):
        bans = sorted([h for h in final if kind_side[h] == ("BAN", side)], key=lambda h: last_x[h],
                      reverse=side == "RED")
        if len(bans) > 4:
            d.notes.append(f"BAN {side}: {len(bans)} heroes seen in the ban row, the 4 most seen kept")
            keep4 = set(sorted(bans, key=lambda h: -count[h])[:4])
            bans = [h for h in bans if h in keep4]
        placed[("BAN", side)] = ban_places(bans, pool_of(content or {}, "BAN", side))
        grid = grids[side]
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


def last_run(hits: list[float], gap: float = 80) -> list[float]:
    """The hits that belong to the run nearest the game: walking back from the last hit while they stay close."""
    run = hits[-1:]
    for t in reversed(hits[:-1]):
        if run[0] - t > gap:
            break
        run.insert(0, t)
    return run


def began(coarse: list[tuple[float, int]], shown: float, least: int = 2) -> float:
    """The first second of a coarse look (second, heroes found) that shows heroes on the way back from `shown` (a frame
    of the draft), one frame without them in between being a cut to the players. A frame shows heroes when the reader
    finds `least` of them: a single find before the draft is more often a hero on another screen."""
    first, missed = shown, 0
    for t, n in sorted((t, n) for t, n in coarse if t < shown)[::-1]:
        if n >= least:
            first, missed = t, 0
        else:
            missed += 1
            if missed > 1:
                break
    return first


def passed(coarse: list[tuple[float, int]], step: float, gap: float = 80) -> bool:
    """Whether a coarse look made from the end backwards has passed the draft: it holds the last run of frames with six
    heroes whole (no frame of it closer than `gap` to the earliest frame looked at), and the two frames without heroes
    before it, where the draft began (see began)."""
    hits = sorted(t for t, n in coarse if n >= 6)
    if not hits:
        return False
    looked = min(t for t, _ in coarse)
    run = last_run(hits, gap)
    return looked < run[0] - gap and looked <= began(coarse, run[0]) - 1.5 * step


def reached(hits: list[float], gap: float = 80, least: int = 2) -> bool:
    """Whether a coarse look made from the game backwards has met the end of the draft: `least` frames showing it
    (`hits`, their seconds) close together, as a single one may be heroes on another screen. Enough where only the lock
    of the draft is wanted, not its start (games before 2026, ADR-059)."""
    return len(last_run(sorted(hits), gap)) >= least if hits else False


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


# Some broadcasts draw the draft over the player cameras: the bans in a row of grey icons, under it ten tall cards that
# show each player's photo until the pick, then hero art with no icon the reader knows. Each layout gives the card left
# edges at 1920 wide, the outer card of each team first; the top and size of the cards; the part of a card compared
# (clear of the lane mark and the name, above the pick rate the broadcast lays over a new card for a moment); the band of
# the ban row's centres; where a card carries its player's name written downwards, if it does.
@dataclass(frozen=True)
class CamLayout:
    name: str
    left: dict
    top: int
    width: int
    height: int
    art: tuple
    ban_y: tuple
    name_column: tuple | None = None


CAM_LAYOUTS = (
    # W26: cards apart over the camera picture, the lane mark above each card.
    CamLayout("W26", {"BLUE": [40, 220, 400, 580, 760], "RED": [1710, 1530, 1350, 1170, 990]}, 800, 170, 250,
              (55, 12, 110, 110), (700, 770)),
    # S26 (Vietnam, spring 2026): a strip of cards side by side along the bottom, the player's name down the left of each.
    CamLayout("S26", {"BLUE": [0, 166, 332, 498, 664], "RED": [1754, 1588, 1422, 1256, 1090]}, 830, 166, 250,
              (45, 30, 110, 110), (745, 820), name_column=(0, 0, 36, 250)),
)
LANES = ["TOP", "JUNGLE", "MID", "DRAGON", "SUPPORT"]
CAM_SCORE = 0.75
CAM_MARGIN = 0.1


def cam_crops(frame) -> list[list]:
    """The art of the ten cards of each layout of CAM_LAYOUTS, blue outer card first, at half size."""
    import cv2
    k = frame.shape[1] / 1920
    out = []
    for layout in CAM_LAYOUTS:
        ax, ay, aw, ah = layout.art
        crops = []
        for side in ("BLUE", "RED"):
            for left in layout.left[side]:
                x0, y0 = int((left + ax) * k), int((layout.top + ay) * k)
                crop = frame[y0:y0 + int(ah * k), x0:x0 + int(aw * k)]
                crops.append(cv2.resize(crop, (aw // 2, ah // 2), interpolation=cv2.INTER_AREA))
        out.append(crops)
    return out


def _likeness(crop, template) -> float:
    """How alike a card's art and a template card are, allowing a shift of a few pixels."""
    import cv2
    e = 3
    return float(cv2.matchTemplate(crop, template[e:-e, e:-e], cv2.TM_CCOEFF_NORMED).max())


def cam_picks(frames: list[tuple[float, list[Seen], list]], content: dict, layout: CamLayout = CAM_LAYOUTS[0],
              from_start: bool = True) -> tuple[dict[float, list[Seen]], list[str]]:
    """Picks of the draft drawn over the player cameras. frames: (second, the reader's finds, the crops of this layout
    from cam_crops) in time order, from the start of the draft every few seconds, or (from_start False) a few frames
    of its start and then its end only: the cards at the first of those may already show some of the picks.

    After the lock the broadcast puts each team's cards in lane order from its outer edge (top, jungle, mid, dragon,
    support), so the cards of the last frames showing the draft are the heroes of the game's record, by lane. Every
    card of every frame is compared with those; a card clearly like one of them shows that hero. Returns the heroes
    found that way per second, as finds of the pick row for read(), and notes."""
    lanes: dict[str, list[str]] = {}
    for side in ("BLUE", "RED"):
        s = next((x for x in content.get("sides") or [] if x.get("side") == side), {})
        by = {p.get("lane"): (p.get("hero") or {}).get("id") for p in s.get("participants") or []}
        if any(not by.get(lane) for lane in LANES):
            return {}, [f"cam draft: the record has no hero for every lane of {side}"]
        lanes[side] = [by[lane] for lane in LANES]
    # Frames of the draft: grey heroes in the ban row.
    shown = [i for i, (_, seen, _) in enumerate(frames)
             if sum(1 for s in seen if s.grey and layout.ban_y[0] <= s.box[1] + s.box[3] / 2 <= layout.ban_y[1]) >= 3]
    if len(shown) < 4:
        return {}, ["cam draft: ban row not found"]
    templates = frames[shown[-1]][2]
    before = [frames[i][2] for i in shown[-4:-1]]
    steady = sum(1 for crops in before if all(_likeness(c, t) >= 0.8 for c, t in zip(crops, templates)))
    if steady < 2:
        return {}, ["cam draft: the cards of the last draft frames differ"]
    found: dict[float, list[Seen]] = defaultdict(list)
    notes = []
    during = frames[shown[0]:shown[-1] + 3]
    for side_index, side in enumerate(("BLUE", "RED")):
        mine = templates[side_index * 5:side_index * 5 + 5]
        if any(_likeness(mine[a], mine[b]) >= 0.6 for a in range(5) for b in range(5) if a != b):
            notes.append(f"cam draft: two cards of {side} alike at the end, its picks not read")
            continue
        # The bans come first: no card shows a hero yet when the ban row starts to fill. Cards that do are not this
        # draft's cards.
        first = frames[shown[0]][2][side_index * 5:side_index * 5 + 5]
        filled = sum(1 for c in first if any(_likeness(c, tpl) >= CAM_SCORE for tpl in mine))
        if filled == 5 or from_start and filled:
            notes.append(f"cam draft: cards of {side} already filled when the bans start, its picks not read")
            continue
        seen_here: list[tuple[float, Seen]] = []
        moved = 0
        for t, _, crops in during:
            for place in range(5):
                scores = sorted(((_likeness(crops[side_index * 5 + place], tpl), j) for j, tpl in enumerate(mine)),
                                reverse=True)
                (best, j), (second, _) = scores[0], scores[1]
                if best < CAM_SCORE or best - second < CAM_MARGIN:
                    continue
                box = (layout.left[side][place], layout.top, layout.width, layout.height)
                seen_here.append((t, Seen(lanes[side][j], box, False, round(best, 3))))
                moved += place != j
        # The lanes hold only once the cards were put in lane order; cards never seen elsewhere may be the pick order
        # of a broadcast that left the draft before reordering, unless they stayed long enough.
        if not moved and len(seen_here) < 5 * 8:
            notes.append(f"cam draft: cards of {side} never seen out of lane order and shown briefly, its picks not"
                         f" read")
            continue
        for t, s in seen_here:
            found[t].append(s)
    return dict(found), notes


def with_cam_picks(frames: list[tuple[float, list[Seen], list]], found: dict[float, list[Seen]],
                   layout: CamLayout = CAM_LAYOUTS[0]) -> list:
    """The frames for read() with the heroes of the cards in place of the reader's finds below the ban row: the cards
    show no icon, so what the reader finds there is not a pick."""
    return [(t, [s for s in seen if s.box[1] + s.box[3] / 2 <= layout.ban_y[1]] + found.get(t, []))
            for t, seen, _ in frames]


def cam_names(frame, cards: list[dict], layout: CamLayout, text_reader, people: list[dict]) -> list[dict]:
    """The player names of a layout whose cards carry them, written downwards along the card's left edge: each card at
    the lock gets the name on the layout card it stands on. Returns the cards with text, playerId, score."""
    import cv2
    if not cards or not layout.name_column:
        return cards
    k = frame.shape[1] / 1920
    nx, ny, nw, nh = layout.name_column
    out = [dict(c) for c in cards]
    for side in ("BLUE", "RED"):
        for left in layout.left[side]:
            middle = left + layout.width / 2
            near = min(out, key=lambda c: abs(c["x"] - middle))
            if abs(near["x"] - middle) > layout.width / 2:
                continue
            x0, y0 = int((left + nx) * k), int((layout.top + ny) * k)
            column = cv2.rotate(frame[y0:y0 + int(nh * k), x0:x0 + int(nw * k)], cv2.ROTATE_90_COUNTERCLOCKWISE)
            # A line this thin is read only with a margin around it; the reading differs with the size and with
            # light on dark or dark on light, so each is read and the surest name kept. Stray marks come as lines of
            # their own, and the narrow capital U of these cards is often read as L.
            best = (None, 0.0, "")
            for size in (2.0, 1.5):
                big = cv2.resize(column, None, fx=size / k, fy=size / k, interpolation=cv2.INTER_CUBIC)
                for dark in (False, True):
                    picture = 255 - big if dark else big
                    picture = cv2.copyMakeBorder(picture, 30, 30, 30, 30, cv2.BORDER_CONSTANT,
                                                 value=(255, 255, 255) if dark else (0, 0, 0))
                    lines = [line.text.strip() for line in text_reader.lines(picture) if line.text.strip()]
                    for text in dict.fromkeys([" ".join(lines), *lines]):
                        for guess in dict.fromkeys([text, text.replace("L", "U")]):
                            p, score = match_name(guess, people)
                            if p and score > best[1] or not best[2]:
                                best = (p, score if p else 0.0, text)
            p, score, text = best
            if p:
                near.update(text=text, playerId=p["id"], score=round(score, 2))
            elif text:
                near["text"] = text
    return out


def in_cam_ban_row(seen: list[Seen]) -> int:
    """How many grey heroes stand in the ban row of some layout of CAM_LAYOUTS (the most of any layout)."""
    return max(sum(1 for s in seen if s.grey and lay.ban_y[0] <= s.box[1] + s.box[3] / 2 <= lay.ban_y[1])
               for lay in CAM_LAYOUTS)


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
    one hero of that kind left over gets it, with no second, but a ban only where the four then stand as the record has
    them, in either direction: elsewhere the places of the bans read are not sure. A team whose record has none of a kind (games before 2021
    often keep no bans) keeps what was read. Returns notes."""
    notes = []
    for t in turns:
        pool = [h for h in pool_of(content, t["kind"], t["side"]) if h]
        if t.get("hero") and pool and t["hero"] not in pool:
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
                order = [t["hero"] or left[0] for t in mine]
                if kind == "BAN" and len(mine) == BANS and ban_order(order, pool_of(content, kind, side)) is None:
                    notes.append(f"turn {empty[0]['order']}: the bans of {side} stand in another order than in the"
                                 f" record, left empty")
                    continue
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
