"""The game's own observer panel during play: the five players of each team down the left (blue) and right (red) edges
of the screen, each as a line with the player's name over a row with the hero's head, the main tier-3 emblem and the
summoner spell (heads at the outer edge, the row mirrored on the right). Broadcasts show it from 2020 on.

From a few frames of a game it reads, for each hero of the game, who played it (the name over its head, matched to the
team's roster) and, when asked, its spell and main emblem. The names are read on the whole panel at once (a name cut
out alone is too small for the text finder); each name line gives the row under it, where the head is matched with the
side's five heroes. A hero drawn in a skin may match no head: when the four other heads of a side are clear and one
name line of that side is left, the hero left is that line's. Each frame votes; a reading needs two frames and a clear
majority.
"""
from __future__ import annotations

import os
import re
from collections import Counter, defaultdict
from dataclasses import dataclass

import cv2
import numpy as np

import catalog
import kept_pictures
from draft import match_name

# Where each panel stays, as shares of the frame: the outer eighth of the width, below the top bar and above the
# player cameras.
PANEL_WIDTH = 0.125
TOP, BOTTOM = 0.1, 0.95
TEXT_SCALE = 2.0
# A name line starts (left panel) or ends (right panel) this many line heights from the frame's edge at most.
NAME_EDGE = 4.5
# The head under a name line: its side in line heights, and where to look for it.
HEAD_SIZES = (1.6, 1.8, 2.0, 2.2, 2.4, 2.6)
HEAD_BELOW = 3.4
HEAD_ACROSS = 3.6
# The share of a catalogue picture kept for matching: the panel draws a frame, a level number and a status dot over
# the head's edges. Emblem and spell icons are matched through their transparency, which leaves out their background
# (emblems are shapes on the panel, spells are round), and a thin rim.
HEAD_EDGE = 6
HEAD_SCORE = 0.6
HEAD_MARGIN = 0.06
ICON_EDGE = 10
ICON_SCORE = 0.55
ICON_MARGIN = 0.05
# The spell is a round icon at a place of its broadcast: its middle so many head sides from the head's middle, away from
# the frame's edge, with the icon's sides there. Most panels have it past the emblem; those of 2021 and some of 2022
# have it right after the head, with the dot of the ultimate where the others have the spell. On cooldown it is dimmed
# under a thin ring, so only the disc inside the ring is compared, whose shades keep their pattern when dimmed. A
# search of the whole row left those icons unread.
SPELL_PLACES = {2.05: (0.78, 0.86, 0.94), 1.2: (0.6, 0.68, 0.76)}
SPELL_REACH = 0.72
SPELL_DISC = 0.42
SPELL_SCORE = 0.5
SPELL_MARGIN = 0.08
# How far the best icon leads the next, over a panel's rows: 0.2 and more at the place of the spells, 0.11 or less at
# the other one. A game whose best place leads by less shows its spells elsewhere, and none is read.
SPELL_SEEN = 0.14
# Punish changes its picture once it is upgraded: a blue and white fist, where the catalogue has a green one, which was
# read as Teleport. The upgraded picture, cut from the AIC 2026 board, is kept beside this file.
PUNISH, PUNISH_UPGRADED = "trung-tri", os.path.join(os.path.dirname(os.path.abspath(__file__)), "punish_upgraded.png")
# A reading is kept when two frames or more read it and most frames that read anything for the hero agree.
MAJORITY = 0.6
# The panel is read on moments of play spread over the game, past its first minute and before its last half minute.
PLAY_FROM, PLAY_BEFORE_END = 60.0, 30.0
LETTERS = re.compile(r"[^\W\d_]", re.UNICODE)
# Catalogue pictures are kept at most this side (panel icons are under 70 pixels), and at most this many sized copies.
PICTURE_SIDE = 128
SIZED_KEPT = 4000


@dataclass
class Row:
    """A name line of the panel (its text and where its top is) and the head under it: the hero, None when no head is
    clear, with where the head is."""
    side: str
    text: str
    line: int
    hero: str | None
    x: int
    y: int
    size: int
    score: float


def play_seconds(found: dict, n: int) -> list[float]:
    """Video seconds of n moments of play spread over a game found in a video ({start, lastClock, pauses}): game clock
    seconds plus the pauses before them."""
    last = max(PLAY_FROM + 1, found["lastClock"] - PLAY_BEFORE_END)
    out = []
    for clock in np.linspace(PLAY_FROM, last, n):
        paused = sum(p["durationSeconds"] for p in found.get("pauses") or [] if p["atSeconds"] <= clock)
        out.append(float(found["start"] + clock + paused))
    return out


def _picture(data: bytes | None):
    """The picture in colour, and its opacity as a mask when it has one."""
    if not data:
        return None
    pic = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_UNCHANGED)
    if pic is None:
        return None
    if max(pic.shape[:2]) > PICTURE_SIDE:
        pic = cv2.resize(pic, (PICTURE_SIDE, PICTURE_SIDE), interpolation=cv2.INTER_AREA)
    if pic.ndim == 2:
        return cv2.cvtColor(pic, cv2.COLOR_GRAY2BGR), None
    if pic.shape[2] == 4:
        mask = pic[:, :, 3]
        return pic[:, :, :3].copy(), (mask if (mask < 128).any() else None)
    return pic, None


class PanelKit:
    """Catalogue pictures of heroes (with their old looks), spells and tier-3 emblems."""

    def __init__(self, things: list[dict]):
        self.heads: dict[str, list] = defaultdict(list)
        self.spells: dict[str, list] = defaultdict(list)
        self.emblems: dict[str, list] = defaultdict(list)
        self.names = {t["id"]: t["name"] for t in things}
        self.codes = {t["id"]: t.get("code") for t in things}
        for t in things:
            if t["kind"] == "hero":
                target, urls = self.heads, t["icons"][:1] + (t.get("old") or [])
            elif t["kind"] == "spell":
                target, urls = self.spells, t["icons"][:1]
            elif t["kind"] == "enchantment" and t.get("tier") == 3:
                target, urls = self.emblems, t["icons"][:1]
            else:
                continue
            for url in urls:
                pic = _picture(catalog.icon_fetch(url))
                if pic is not None:
                    target[t["id"]].append(pic)
            if t["kind"] == "spell" and t.get("code") == PUNISH:
                with open(kept_pictures.required(PUNISH_UPGRADED), "rb") as handle:
                    target[t["id"]].append(_picture(handle.read()))
        self._sized: dict = {}

    def template(self, kind: str, thing: str, k: int, size: int, edge: int):
        """The picture at that size with its rim cut, and its mask (None for heads, which are drawn whole)."""
        key = (kind, thing, k, size)
        tpl = self._sized.get(key)
        if tpl is None:
            if len(self._sized) >= SIZED_KEPT:
                self._sized.clear()
            pic, mask = getattr(self, kind)[thing][k]
            cut = size // edge
            inner = slice(cut, size - cut)
            tpl = (cv2.resize(pic, (size, size), interpolation=cv2.INTER_AREA)[inner, inner],
                   None if mask is None or kind == "heads" else
                   (cv2.resize(mask, (size, size), interpolation=cv2.INTER_AREA)[inner, inner] >= 128)
                   .astype(np.float32))
            self._sized[key] = tpl
        return tpl


def _best(area, kit: PanelKit, kind: str, thing: str, sizes, edge: int):
    """The best match of one catalogue thing in an area: (score, top left of the whole icon, side)."""
    best = (-1.0, (0, 0), 0)
    for k in range(len(getattr(kit, kind)[thing])):
        for size in sizes:
            tpl, mask = kit.template(kind, thing, k, size, edge)
            if area.shape[0] < tpl.shape[0] or area.shape[1] < tpl.shape[1]:
                continue
            if mask is None:
                scores = cv2.matchTemplate(area, tpl, cv2.TM_CCOEFF_NORMED)
            else:
                # A flat patch under the mask gives no number.
                scores = np.nan_to_num(cv2.matchTemplate(area, tpl, cv2.TM_CCOEFF_NORMED, mask=mask), nan=-1.0,
                                       posinf=-1.0, neginf=-1.0)
            _, score, _, at = cv2.minMaxLoc(scores)
            if score > best[0]:
                cut = size // edge
                best = (float(score), (at[0] - cut, at[1] - cut), size)
    return best


def _ranked(area, kit: PanelKit, kind: str, things, sizes, edge: int):
    return sorted(((*_best(area, kit, kind, thing, sizes, edge), thing) for thing in things
                   if getattr(kit, kind).get(thing)), key=lambda r: -r[0])


def name_lines(frame, side: str, text_reader):
    """The lines of the side's panel that may be player names, in frame pixels: (text, x, y, w, h)."""
    h, w = frame.shape[:2]
    y0, y1 = int(h * TOP), int(h * BOTTOM)
    width = int(w * PANEL_WIDTH)
    x0 = 0 if side == "BLUE" else w - width
    area = cv2.resize(frame[y0:y1, x0:x0 + width], None, fx=TEXT_SCALE, fy=TEXT_SCALE,
                      interpolation=cv2.INTER_CUBIC)
    out = []
    for line in text_reader.lines(area):
        if len(LETTERS.findall(line.text)) < 2:
            continue
        lx, ly, lw, lh = (v / TEXT_SCALE for v in line.box)
        lx, ly = lx + x0, ly + y0
        edge = lx if side == "BLUE" else w - (lx + lw)
        if edge > NAME_EDGE * lh:
            continue
        out.append((line.text, int(lx), int(ly), int(lw), int(lh)))
    # The reader may give a line and a piece of it: keep the longest line of each place.
    out.sort(key=lambda r: -r[3])
    kept = []
    for r in out:
        if all(abs(r[2] - k[2]) > 0.6 * k[4] for k in kept):
            kept.append(r)
    return sorted(kept, key=lambda r: r[2])


def _clear(ranked) -> bool:
    """Whether the best head of a row fits well and leads the next one."""
    return bool(ranked) and ranked[0][0] >= HEAD_SCORE and (len(ranked) == 1 or
                                                            ranked[0][0] - ranked[1][0] >= HEAD_MARGIN)


def rows(frame, side: str, hero_ids: list[str], kit: PanelKit, text_reader) -> list[Row]:
    """Each name line of the side's panel with the hero whose head is under it when one of the side's heroes is
    clearly there, else with no hero."""
    h, w = frame.shape[:2]
    lines = []
    for text, lx, ly, lw, lh in name_lines(frame, side, text_reader):
        top, bottom = ly + lh, min(h, ly + lh + int(HEAD_BELOW * lh))
        if side == "BLUE":
            left, right = 0, min(w, lx + int(HEAD_ACROSS * lh))
        else:
            left, right = max(0, lx + lw - int(HEAD_ACROSS * lh)), w
        sizes = sorted({max(12, int(f * lh)) for f in HEAD_SIZES})
        lines.append((text, ly, left, top, frame[top:bottom, left:right], sizes))

    # Broadcasts of 2020 and early 2021 mirror the heads of the red side. All rows of a panel are drawn the same way
    # round: the one whose clear heads fit better.
    looks = [[_ranked(cv2.flip(area, 1) if mirrored else area, kit, "heads", hero_ids, sizes, HEAD_EDGE)
              for *_, area, sizes in lines] for mirrored in ((False, True) if side == "RED" else (False,))]
    mirrored = max(range(len(looks)), key=lambda k: sum(r[0][0] for r in looks[k] if _clear(r)))

    out, loose = [], []
    for (text, ly, left, top, area, _), ranked in zip(lines, looks[mirrored]):
        if not _clear(ranked):
            loose.append(Row(side, text, ly, None, 0, 0, 0, 0.0))
            continue
        score, (ax, ay), size, hero = ranked[0]
        if mirrored:
            ax = area.shape[1] - ax - size
        out.append(Row(side, text, ly, hero, left + ax, top + ay, size, score))
    # One hero under two names: the weaker reading is wrong.
    best: dict[str, Row] = {}
    for r in out:
        if r.hero not in best or r.score > best[r.hero].score:
            best[r.hero] = r
    return sorted(list(best.values()) + loose, key=lambda r: r.line)


def settle(side_rows: list[Row], hero_ids: list[str], named) -> list[Row]:
    """The rows of one side with a hero. A row without a clear head gets the one hero no other row has when the
    side's other heads are all clear and it is the only such row whose name is one of the team's players (named);
    its head is placed where the other rows have theirs."""
    known = [r for r in side_rows if r.hero]
    loose = [r for r in side_rows if not r.hero and named(r.text)]
    left = [h for h in hero_ids if h not in {r.hero for r in known}]
    if len(known) == len(hero_ids) - 1 and len(left) == 1 and len(loose) == 1:
        r = loose[0]
        r.hero = left[0]
        r.x = int(np.median([k.x for k in known]))
        r.y = r.line + int(np.median([k.y - k.line for k in known]))
        r.size = int(np.median([k.size for k in known]))
        known.append(r)
    return sorted(known, key=lambda r: r.y)


def _texts(text: str) -> list[str]:
    """The name as read, and without the team's tag in front ("SGP Jiro", "FG.geTZILA")."""
    text = text.strip()
    out = [text]
    parts = re.split(r"[\s.·•_]+", text, maxsplit=1)
    if len(parts) == 2 and parts[1]:
        out.append(parts[1])
    return out


# Letters the text finder takes for digits on the panel's small type ("NT22" for NTzz), and l for i: a name read with
# them is matched again with both sides folded.
FOLD = str.maketrans("0125689i", "olzsgbgl")


def _folded(text: str) -> str:
    return (text or "").lower().translate(FOLD)


def player_of(text: str, people: list[dict]):
    """The team's player the name line names, with how sure; the line may carry the team's tag in front."""
    best = (None, 0.0)
    for t in _texts(text):
        player, score = match_name(t, people)
        if player and score > best[1]:
            best = (player, score)
    if best[0] is None and people:
        folded = [dict(p, name=_folded(p["name"]), names=[_folded(n) for n in p.get("names") or []], _of=p)
                  for p in people]
        for t in _texts(text):
            player, score = match_name(_folded(t), folded)
            if player and score > best[1]:
                best = (player["_of"], score)
    return best


def candidates(kit: PanelKit, kind: str, spells: set[str] | None = None) -> list[str]:
    """The catalogue things of a kind an icon is matched with: for spells, only those the game's patch has when known
    (a spell added later, such as Teleport, would otherwise take the place of one drawn otherwise on the broadcast)."""
    return [t for t in getattr(kit, kind) if kind != "spells" or spells is None or t in spells]


def spells_at(frame, row: Row, kit: PanelKit, size: int, across: float,
              allowed: set[str] | None = None) -> list[tuple[float, str]]:
    """The spells by how well they match the place so many head sides from the head, bright or on cooldown.
    allowed: the spells the game's patch has, None for every one."""
    h, w = frame.shape[:2]
    x = row.x + size / 2 + across * size * (1 if row.side == "BLUE" else -1)
    y, reach = row.y + size / 2, SPELL_REACH * size
    area = frame[max(0, int(y - reach)):min(h, int(y + reach)), max(0, int(x - reach)):min(w, int(x + reach))]
    ranked = []
    for spell in candidates(kit, "spells", allowed):
        pictures, best = kit.spells[spell], -1.0
        for picture, _ in pictures:
            for side in (int(size * f) for f in SPELL_PLACES[across]):
                if min(area.shape[:2]) < side:
                    continue
                disc = np.zeros((side, side), np.float32)
                cv2.circle(disc, (side // 2, side // 2), int(side * SPELL_DISC), 1, -1)
                icon = cv2.resize(picture, (side, side), interpolation=cv2.INTER_AREA)
                scores = np.nan_to_num(cv2.matchTemplate(area, icon, cv2.TM_CCOEFF_NORMED, mask=disc), nan=-1.0,
                                       posinf=-1.0, neginf=-1.0)
                best = max(best, float(scores.max()))
        ranked.append((best, spell))
    return sorted(ranked, key=lambda r: -r[0])


def _lead(ranked) -> float:
    return ranked[0][0] - ranked[1][0] if len(ranked) > 1 else 0.0


def spell_of(ranked) -> str | None:
    """The spell that a place shows, or None when no icon matches it well enough."""
    if not ranked or ranked[0][0] < SPELL_SCORE:
        return None
    return ranked[0][1] if len(ranked) == 1 or _lead(ranked) >= SPELL_MARGIN else None


def place_of(leads: dict[float, list[float]]) -> float | None:
    """The place where the broadcast draws the spells, from the mean lead of each frame's rows at each place. The middle
    frame decides, for some frames show a replay without the panel."""
    if not any(leads.values()):
        return None
    place = max(leads, key=lambda across: float(np.median(leads[across] or [0.0])))
    return place if float(np.median(leads[place])) >= SPELL_SEEN else None


def icons_of(frame, row: Row, kit: PanelKit, size: int | None = None, spells: set[str] | None = None) -> dict:
    """The main emblem in the head's row, and the ranked spells at each place that a panel may have them. size: the side
    of the panel's heads (all are drawn alike; a single head may match a little small), else the row's. spells: the
    spells the game's patch has, None for every one."""
    w = frame.shape[1]
    s = size or row.size
    top, bottom = max(0, row.y - int(0.15 * s)), row.y + int(1.15 * s)
    if row.side == "BLUE":
        left, right = row.x + int(0.9 * s), min(w, row.x + int(3.9 * s))
    else:
        left, right = max(0, row.x + s - int(3.9 * s)), row.x + int(0.1 * s)
    area = frame[top:bottom, left:right]
    sizes = sorted({max(10, int(s * f)) for f in (0.7, 0.8, 0.9, 1.0, 1.1)})
    out = {"spells": {across: spells_at(frame, row, kit, s, across, spells) for across in SPELL_PLACES}}
    ranked = _ranked(area, kit, "emblems", list(kit.emblems), sizes, ICON_EDGE)
    if ranked and ranked[0][0] >= ICON_SCORE and (len(ranked) == 1 or ranked[0][0] - ranked[1][0] >= ICON_MARGIN):
        out["emblems"] = ranked[0][3]
    return out


def _decided(counter: Counter):
    if not counter:
        return None, 0
    top, n = counter.most_common(1)[0]
    return (top, n) if n >= 2 and n >= MAJORITY * sum(counter.values()) else (None, n)


def read(frames, sides: dict[str, list[str]], people: dict[str, list[dict]], kit: PanelKit, text_reader,
         with_icons: bool, allowed: set[str] | None = None) -> dict:
    """frames: (second, frame) of play, any iterable (one frame is held at a time); sides: side -> its heroes' ids;
    people: side -> that team's players; allowed: the spells the game's patch has, None for every one. Returns
    {players: [{side, heroId, playerId, text, votes}], spells, emblems: [{side, heroId, id, name, votes}], frames,
    notes}."""
    players, texts = defaultdict(Counter), defaultdict(Counter)
    spells, emblems = {across: defaultdict(Counter) for across in SPELL_PLACES}, defaultdict(Counter)
    leads = {across: [] for across in SPELL_PLACES}
    seen = used = read_rows = 0
    for _, frame in frames:
        seen += 1
        found = []
        for side, hero_ids in sides.items():
            mine = people.get(side) or []
            found += settle(rows(frame, side, hero_ids, kit, text_reader), hero_ids,
                            lambda text, mine=mine: player_of(text, mine)[0] is not None)
        used += bool(found)
        read_rows += len(found)
        size = int(np.median([r.size for r in found])) if found else None
        shown = {across: [] for across in SPELL_PLACES}
        for r in found:
            key = (r.side, r.hero)
            texts[key][r.text] += 1
            player, _ = player_of(r.text, people.get(r.side) or [])
            if player:
                players[key][player["id"]] += 1
            if with_icons:
                got = icons_of(frame, r, kit, size, allowed)
                for across, ranked in got["spells"].items():
                    shown[across].append(_lead(ranked))
                    spell = spell_of(ranked)
                    if spell:
                        spells[across][key][spell] += 1
                if "emblems" in got:
                    emblems[key][got["emblems"]] += 1
        for across, mine in shown.items():
            if mine:
                leads[across].append(float(np.mean(mine)))
    notes = [f"observer panel: rows read on {used} of {seen} frames, {read_rows} rows"]
    out_players = []
    for (side, hero), counter in players.items():
        player, n = _decided(counter)
        if player:
            out_players.append({"side": side, "heroId": hero, "playerId": player, "votes": n,
                                "text": texts[(side, hero)].most_common(1)[0][0]})
    for side in sides:
        mine = Counter(p["playerId"] for p in out_players if p["side"] == side)
        twice = {pid for pid, n in mine.items() if n > 1}
        if twice:
            notes.append(f"{side}: a player read on two heroes, both left out")
            out_players = [p for p in out_players if not (p["side"] == side and p["playerId"] in twice)]
        missing = [kit.codes.get(h) or h for h in sides[side]
                   if not any(p["side"] == side and p["heroId"] == h for p in out_players)]
        if missing:
            heard = {kit.codes.get(h) or h: texts[(side, h)].most_common(1)[0][0]
                     for h in sides[side] if texts[(side, h)]}
            notes.append(f"{side}: no player for {', '.join(missing)}"
                         + (f" (read {heard})" if any(m in heard for m in missing) else ""))
    place = place_of(leads)
    if with_icons and used and place is None:
        notes.append("no spells: no icon stands out at a known place of the panel")
    out = {"players": out_players, "spells": [], "emblems": [], "frames": used, "notes": notes}
    for source, target in ((spells.get(place, {}), out["spells"]), (emblems, out["emblems"])):
        for (side, hero), counter in source.items():
            thing, n = _decided(counter)
            if thing:
                target.append({"side": side, "heroId": hero, "id": thing, "name": kit.names.get(thing), "votes": n})
    return out
