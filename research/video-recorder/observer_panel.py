"""The game's own observer panel during play: the five players of each team down the left (blue) and right (red) edges
of the screen, each as a line with the player's name over a row with the hero's head, the main tier-3 emblem and the
summoner spell (heads at the outer edge, the row mirrored on the right). Broadcasts show it from 2020 on.

From a few frames of a game it reads, for each hero of the game, who played it (the name over its head, matched to the
team's roster) and, when asked, its spell and main emblem. The names are read on the whole panel at once (a name cut
out alone is too small for the text finder); each name line gives the row under it, where the head is matched with the
side's five heroes. A hero drawn in a skin may match no head, and fits others nearly as well in a single frame: so the
fits of a row are averaged over the frames, and the five rows of a side are given to its five heroes all at once.
Spells and emblems are voted for by the frames; a reading needs two frames and a clear majority.
"""
from __future__ import annotations

import os
import re
from collections import Counter, defaultdict
from dataclasses import dataclass
from itertools import combinations, permutations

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
# Lines nearer than this, in line heights, are one line and a piece of it; a row nearer than that is one already read.
LINE_APART, ROW_APART = 0.6, 1.5
# The head under a name line: its side in line heights, and where to look for it.
HEAD_SIZES = (1.6, 1.8, 2.0, 2.2, 2.4, 2.6)
HEAD_BELOW = 3.4
HEAD_ACROSS = 3.6
# The share of a catalogue picture kept for matching: the panel draws a frame, a level number and a status dot over
# the head's edges.
HEAD_EDGE = 6
HEAD_SCORE = 0.6
HEAD_MARGIN = 0.06
# All heads of a panel stand alike beside their names. In the whole area under a name a wrong head may fit as well as
# 0.7; one that fits this well is the hero's own and shows where the others of its side are.
HEAD_SURE = 0.75
# How far from there a head is looked for, in head sides, and its sizes beside theirs.
HEAD_REACH = 0.15
HEAD_NEAR = (0.94, 1.0, 1.06)
# How much worse every arrangement that gives a row another hero must fit. With all five rows seen, the heroes that are
# clear leave few places to the others, and a small lead is enough. With a row missing, its hero is free to be given to
# another row; with three heads or more that fit no picture (unknown skins), those rows may change places among
# themselves: only a wide lead counts then. On 143 games of 2021-2026 this gave all 1,355 rows read a hero: 1,273 as
# their players are on record, 80 whose players are not, and two where the frames showed the record to be wrong.
LEAD_ALL, LEAD_PART = 0.05, 0.15
HEAD_WEAK, WEAK_ROWS = 0.5, 2
# A panel has five rows that stand evenly, so many head sides apart (1.67 to 2.1 on the broadcasts of 2021-2026); a row
# is less than this much off its place.
PANEL_ROWS, ROW_GAP, ROW_OFF = 5, (1.5, 2.3), 0.15
ICON_EDGE = 10
ICON_SCORE = 0.55
ICON_MARGIN = 0.05
# The main emblem stands beside the head on the game's own panel since late 2022. Before that broadcasters drew it
# themselves, each in a circle at a place of its own: at the panel's inner edge, beyond it, even outside the head; some
# panels of 2021 have none. So the place beside the head is tried first, then a circle is looked for around the rows of
# a few frames, and taken when enough rows have their clear emblem at one place. The catalogue's picture is drawn on the
# colour behind it: its outline counts as much as its inside. Compared inside its shape alone, a shield fitted hardly
# better than a fan of light, and rows without an emblem got one.
@dataclass(frozen=True)
class EmblemPlace:
    """The middle of a side's emblems from the heads' middles (across, away from the frame's edge; down), how far around
    it to look, and the icon's sides, in head sides. circle: only what a dark circle holds is compared, for its rim
    crosses the picture's corners; else the picture stands on the panel's own colour."""
    across: dict[str, float]
    down: float
    reach: tuple[float, float]
    sizes: tuple[float, ...]
    circle: bool


BESIDE_HEAD = EmblemPlace({"BLUE": 1.05, "RED": 1.05}, 0.0, (0.15, 0.12), (0.86, 0.93, 1.0, 1.06), False)
EMBLEM_DISC = 0.48
EMBLEM_SCORE = 0.55
EMBLEM_MARGIN = 0.08
# What is kept of a frame around each row, in head sides from the head's middle: towards the frame's edge, away from it,
# up and down.
AROUND = (1.9, 4.1, 1.3, 1.0)
# The search for the circles: on pictures whose heads are this many pixels, with these sides of the emblem, on black or
# on a dark shade of the emblem's own colour, not over the head itself.
FIND_HEAD = 30
FIND_SIZES = (0.6, 0.7, 0.8, 0.92, 1.05, 1.2, 1.35, 1.5)
CIRCLE_SHADES = (0.0, 0.35)
FIND_BESIDE = 0.45
FIND_FRAMES = 2
FIND_SCORE, FIND_MARGIN = 0.6, 0.06
# Rows agree on a place when they have it this near and the emblem about as large; this share of the rows must.
FIND_NEAR, FIND_ALIKE, FIND_AGREE = 0.15, 0.16, 0.4
# The spell is a round icon at a place of its broadcast: its middle so many head sides from the head's middle, away from
# the frame's edge. Most panels have it past the emblem; those of 2021 and some of 2022 have it right after the head,
# with the dot of the ultimate where the others have the spell. On cooldown it is dimmed under a thin ring, so only the
# disc inside the ring is compared, whose shades keep their pattern when dimmed. A search of the whole row left those
# icons unread.
SPELL_PLACES = (2.05, 1.2)
# The icon's sides in head sides: broadcasts of every year draw it between these. Purify is drawn smaller in its circle
# than the catalogue has it and fits at the small end only; without that end it was left out or read as Teleport.
SPELL_SIZES = (0.6, 0.66, 0.72, 0.78, 0.86)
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
    """A name line of the panel (its text and where its top is) with how well the head under it fits each hero of the
    side, and where that head is."""
    side: str
    text: str
    line: int
    fits: dict[str, float]
    x: int
    y: int
    size: int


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
        # The emblems as broadcasters drew them in circles of their own colours, cut to the circle.
        self.circles: dict[str, list] = defaultdict(list)
        self.names = {t["id"]: t["name"] for t in things}
        self.codes = {t["id"]: t.get("code") for t in things}
        for t in things:
            if t["kind"] == "hero":
                target, urls = self.heads, t["icons"][:1] + (t.get("old") or []) + (t.get("panel") or [])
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
            for url in t.get("circles") or [] if target is self.emblems else []:
                self.circles[t["id"]].append(_picture(catalog.icon_fetch(url))[0])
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
    """The lines of the side's panel that may be player names, in frame pixels: (text, x, y, w, h). Broadcasts write the
    red side's names in a dark red the text finder misses: where it finds fewer than a panel has, they are read again on
    the brightest channel."""
    h, w = frame.shape[:2]
    y0, y1 = int(h * TOP), int(h * BOTTOM)
    width = int(w * PANEL_WIDTH)
    x0 = 0 if side == "BLUE" else w - width
    area = cv2.resize(frame[y0:y1, x0:x0 + width], None, fx=TEXT_SCALE, fy=TEXT_SCALE,
                      interpolation=cv2.INTER_CUBIC)
    kept: list[tuple] = []
    for again in (False, True):
        if again and len(kept) >= PANEL_ROWS:
            break
        out = []
        for line in text_reader.lines(cv2.merge([area.max(axis=2)] * 3) if again else area):
            if len(LETTERS.findall(line.text)) < 2:
                continue
            lx, ly, lw, lh = (v / TEXT_SCALE for v in line.box)
            lx, ly = lx + x0, ly + y0
            edge = lx if side == "BLUE" else w - (lx + lw)
            if edge > NAME_EDGE * lh:
                continue
            out.append((line.text, int(lx), int(ly), int(lw), int(lh)))
        # The reader may give a line and a piece of it: keep the longest line of each place.
        for r in sorted(out, key=lambda r: -r[3]):
            if all(abs(r[2] - k[2]) > LINE_APART * k[4] for k in kept):
                kept.append(r)
    return sorted(kept, key=lambda r: r[2])


def with_opposite(lines: list[tuple], opposite: list[tuple], width: int) -> list[tuple]:
    """A side's name lines and, where it has fewer than a panel's rows, those of the other side at heights it has none
    at, mirrored and without a name: both panels stand alike, and a row whose name is not read still shows its hero."""
    if len(lines) >= PANEL_ROWS:
        return lines
    return lines + [("", width - x - w, y, w, h) for _, x, y, w, h in opposite
                    if all(abs(y - own[2]) > ROW_APART * h for own in lines)]


def _clear(ranked) -> bool:
    """Whether the best head of a row fits well and leads the next one."""
    return bool(ranked) and ranked[0][0] >= HEAD_SCORE and (len(ranked) == 1 or
                                                            ranked[0][0] - ranked[1][0] >= HEAD_MARGIN)


def rows(frame, side: str, hero_ids: list[str], kit: PanelKit, names: list[tuple]) -> list[Row]:
    """Each name line of the side's panel with how well the head under it fits the side's heroes; none when no head of
    the side is sure, which would show where the heads are. A line without a name is a row only under a clear head."""
    h, w = frame.shape[:2]
    lines = []
    for text, lx, ly, lw, lh in names:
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

    sure = []
    for (_, ly, left, top, area, _), ranked in zip(lines, looks[mirrored]):
        if _clear(ranked) and ranked[0][0] >= HEAD_SURE:
            _, (ax, ay), size, _ = ranked[0]
            sure.append((left + (area.shape[1] - ax - size if mirrored else ax), top + ay - ly, size))
    if not sure:
        return []
    x, down, size = (int(np.median(v)) for v in zip(*sure))
    reach = max(2, int(HEAD_REACH * size))
    sizes = sorted({int(size * f) for f in HEAD_NEAR})

    out = []
    for text, ly, *_ in lines:
        left, top = max(0, x - reach), max(0, ly + down - reach)
        area = frame[top:ly + down + size + reach, left:x + size + reach]
        if min(area.shape[:2]) < size:
            continue
        ranked = _ranked(cv2.flip(area, 1) if mirrored else area, kit, "heads", hero_ids, sizes, HEAD_EDGE)
        if text or _clear(ranked):
            out.append(Row(side, text, ly, {hero: score for score, _, _, hero in ranked}, x, ly + down, size))
    return out


def arranged(fits: dict, hero_ids: list[str]) -> dict:
    """Which hero each row of a side shows, from how well its head fits them in each frame: the arrangement of the rows
    over the heroes that fits best as a whole. A row that another arrangement would give another hero nearly as well
    gets none, nor does one left over when a hero of the side is not known. fits: row -> the fits of each frame that
    shows it."""
    often = [row for row, seen in fits.items() if len(seen) >= 2]
    if not often:
        return {}
    mean = [{hero: float(np.mean([seen.get(hero, 0.0) for seen in fits[row]])) for hero in hero_ids} | {None: HEAD_WEAK}
            for row in often]
    heroes = list(hero_ids) + [None] * (len(often) - len(hero_ids))
    plans = sorted(((sum(m[hero] for m, hero in zip(mean, plan)), plan) for plan in permutations(heroes, len(often))),
                   key=lambda p: -p[0])
    best, plan = plans[0]
    weak = sum(m[hero] < HEAD_WEAK for m, hero in zip(mean, plan))
    least = LEAD_ALL if len(often) == len(hero_ids) and weak <= WEAK_ROWS else LEAD_PART
    out = {}
    for k, row in enumerate(often):
        other = next((fit for fit, p in plans if p[k] != plan[k]), None)
        if plan[k] is not None and (other is None or best - other >= least):
            out[row] = plan[k]
    return out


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
            for side in (int(size * f) for f in SPELL_SIZES):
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


@dataclass
class Around:
    """The part of a frame around a row: where the head's middle is in it, which way leads away from the frame's edge,
    and the side of the heads."""
    picture: np.ndarray
    x: float
    y: float
    way: int
    size: int


def around(frame, row: Row, size: int) -> Around:
    h, w = frame.shape[:2]
    way = 1 if row.side == "BLUE" else -1
    x, y = row.x + size / 2, row.y + size / 2
    outer, inner, up, down = (v * size for v in AROUND)
    left, right = (x - outer, x + inner) if way == 1 else (x - inner, x + outer)
    left, top = max(0, int(left)), max(0, int(y - up))
    return Around(frame[top:min(h, int(y + down)), left:min(w, int(right))].copy(), x - left, y - top, way, size)


def _round(side: int):
    """The mask of what a circle holds of a picture of that side."""
    mask = np.zeros((side, side), np.float32)
    cv2.circle(mask, (side // 2, side // 2), int(side * EMBLEM_DISC), 1, -1)
    return mask


def _drawn(picture, mask, side: int, behind):
    """A catalogue picture at that size on a colour."""
    icon = cv2.resize(picture, (side, side), interpolation=cv2.INTER_AREA)
    if mask is None:
        return icon
    solid = cv2.resize(mask, (side, side), interpolation=cv2.INTER_AREA)[..., None] / 255.0
    return (icon * solid + behind * (1 - solid)).astype(np.uint8)


def _in_circles(kit: PanelKit, emblem: str, side: int) -> list:
    """An emblem at that size as circles may hold it: the catalogue's picture on each shade, and the looks kept."""
    drawn = [_drawn(picture, mask, side, _own_colour(picture, mask) * shade)
             for picture, mask in kit.emblems[emblem] for shade in CIRCLE_SHADES]
    return drawn + [_drawn(picture, None, side, None) for picture in kit.circles.get(emblem, [])]


def _own_colour(picture, mask):
    """The emblem's mean colour at full brightness."""
    solid = np.ones(picture.shape[:2])[..., None] if mask is None else mask[..., None] / 255.0
    colour = (picture * solid).sum((0, 1)) / max(1.0, solid.sum())
    return colour * 255 / max(1.0, colour.max())


def _fit(area, icon, mask):
    """How well an icon fits an area at best, and where its top left is then."""
    if area.shape[0] < icon.shape[0] or area.shape[1] < icon.shape[1]:
        return -1.0, (0, 0)
    scores = np.nan_to_num(cv2.matchTemplate(area, icon, cv2.TM_CCOEFF_NORMED, mask=mask), nan=-1.0, posinf=-1.0,
                           neginf=-1.0)
    _, score, _, at = cv2.minMaxLoc(scores)
    return float(score), at


def emblems_at(part: Around, kit: PanelKit, place: EmblemPlace) -> list[tuple[float, str]]:
    """The main emblems by how well they fit that place of the row."""
    size = part.size
    x = part.x + place.across["BLUE" if part.way == 1 else "RED"] * size * part.way
    y = part.y + place.down * size
    across, down = ((max(place.sizes) / 2 + reach) * size for reach in place.reach)
    area = part.picture[max(0, int(y - down)):max(0, int(y + down)), max(0, int(x - across)):max(0, int(x + across))]
    if min(area.shape[:2]) < min(place.sizes) * size:
        return []
    panel = np.median(np.concatenate([area[:3], area[-3:]]).reshape(-1, 3), axis=0)
    ranked = []
    for emblem in candidates(kit, "emblems"):
        best = -1.0
        for side in (int(size * f) for f in place.sizes):
            if place.circle:
                icons, inside = _in_circles(kit, emblem, side), _round(side)
            else:
                icons, inside = [_drawn(*picture, side, panel) for picture in kit.emblems[emblem]], None
            best = max([best, *(_fit(area, icon, inside)[0] for icon in icons)])
        ranked.append((best, emblem))
    return sorted(ranked, key=lambda r: -r[0])


def circle_place(parts: dict[tuple, list[Around]], kit: PanelKit) -> EmblemPlace | None:
    """Where the broadcaster draws the emblems in circles, None when the rows do not agree on a place.
    parts: (side, hero) -> what stands around its row in each frame."""
    icons = [(emblem, f, icon, _round(int(f * FIND_HEAD))) for emblem in candidates(kit, "emblems") for f in FIND_SIZES
             for icon in _in_circles(kit, emblem, int(f * FIND_HEAD))]
    looked, clear = 0, []
    for (side, _), seen in parts.items():
        for part in seen[len(seen) // (FIND_FRAMES + 1)::max(1, len(seen) // (FIND_FRAMES + 1))][:FIND_FRAMES]:
            looked += 1
            scale = FIND_HEAD / part.size
            picture = cv2.resize(part.picture, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
            x, y = part.x * scale, part.y * scale
            beside = FIND_BESIDE * FIND_HEAD
            best = {}
            for left, right in ((0, int(x - beside)), (int(x + beside), picture.shape[1])):
                for emblem, f, icon, mask in icons:
                    score, at = _fit(picture[:, max(0, left):max(0, right)], icon, mask)
                    if score > best.get(emblem, (-1.0,))[0]:
                        half = icon.shape[0] / 2
                        best[emblem] = (score, (left + at[0] + half - x) * part.way / FIND_HEAD,
                                        (at[1] + half - y) / FIND_HEAD, f)
            ranked = sorted(best.items(), key=lambda b: -b[1][0])
            if len(ranked) > 1 and ranked[0][1][0] >= FIND_SCORE and ranked[0][1][0] - ranked[1][1][0] >= FIND_MARGIN:
                clear.append((side, ranked[0][0], *ranked[0][1][1:]))

    def agree(one):
        return [c for c in clear if abs(c[2] - one[2]) < FIND_NEAR and abs(c[4] - one[4]) < FIND_ALIKE]

    rows_there = max((agree(one) for one in clear), key=len, default=[])
    if len(rows_there) < FIND_AGREE * looked or len({emblem for _, emblem, *_ in rows_there}) < 2:
        return None
    middle = float(np.median([c[2] for c in rows_there]))
    across = {side: float(np.median([c[2] for c in rows_there if c[0] == side] or [middle]))
              for side in ("BLUE", "RED")}
    downs, size = [c[3] for c in rows_there], float(np.median([c[4] for c in rows_there]))
    return EmblemPlace(across, (min(downs) + max(downs)) / 2, (0.12, (max(downs) - min(downs)) / 2 + 0.12),
                       tuple(size * f for f in (0.92, 1.0, 1.08)), True)


def emblem_of(frames: list[list[tuple[float, str]]]) -> tuple[str | None, int]:
    """The emblem that the frames of a row fit best on average, with in how many of them it came first."""
    frames = [ranked for ranked in frames if ranked]
    if len(frames) < 2:
        return None, 0
    total = defaultdict(float)
    for ranked in frames:
        for score, emblem in ranked:
            total[emblem] += score / len(frames)
    mean = sorted(((score, emblem) for emblem, score in total.items()), key=lambda m: -m[0])
    votes = sum(ranked[0][1] == mean[0][1] for ranked in frames)
    clear = mean[0][0] >= EMBLEM_SCORE and _lead(mean) >= EMBLEM_MARGIN and votes >= 2
    return (mean[0][1] if clear else None), votes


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
    """The ranked spells at each place that a panel may have them, and the part of the frame around the row, where the
    main emblem is looked for once the rows are known. size: the side of the panel's heads (all are drawn alike), else
    the row's. spells: the spells the game's patch has, None for every one."""
    s = size or row.size
    return {"spells": {across: spells_at(frame, row, kit, s, across, spells) for across in SPELL_PLACES},
            "around": around(frame, row, s)}


def emblems_of(parts: dict[tuple, list[Around]], kit: PanelKit) -> dict[tuple, tuple[str, int]]:
    """The main emblem of each row, with in how many frames it came first: beside the head, or else in the circles of
    the broadcaster."""
    def told(place):
        read = {key: emblem_of([emblems_at(part, kit, place) for part in seen]) for key, seen in parts.items()}
        return {key: found for key, found in read.items() if found[0]}

    beside = told(BESIDE_HEAD)
    if len(beside) * 2 >= len(parts):
        return beside
    place = circle_place(parts, kit)
    circled = told(place) if place else {}
    return max(beside, circled, key=len)


def _decided(counter: Counter):
    if not counter:
        return None, 0
    top, n = counter.most_common(1)[0]
    return (top, n) if n >= 2 and n >= MAJORITY * sum(counter.values()) else (None, n)


def places_of(rows_read: list[Row]) -> list[int]:
    """The place of the panel each row of a side stands at, over all frames: a row keeps its height through a game, so
    rows less than half a head apart are one place."""
    middles: list[list[int]] = []
    out = []
    for r in rows_read:
        near = min(range(len(middles)), key=lambda k: abs(np.median(middles[k]) - r.line), default=None)
        if near is None or abs(np.median(middles[near]) - r.line) > r.size / 2:
            near = len(middles)
            middles.append([])
        middles[near].append(r.line)
        out.append(near)
    return out


def panel_rows(lines: dict[int, list[int]], size: float) -> list[int]:
    """The places that are the panel's rows: a broadcaster's line above the panel, or a sponsor below, is there in
    every frame too, but only the panel's own rows stand evenly. Of the rows of a panel that so many places may be,
    those seen in most frames are taken. lines: place -> the heights of its name line in each frame."""
    often = sorted((place for place, seen in lines.items() if len(seen) >= 2), key=lambda p: np.median(lines[p]))
    at = {place: float(np.median(lines[place])) for place in often}
    best = (0, 0.0, [])
    for one, other in combinations(often, 2):
        for apart in range(1, PANEL_ROWS):
            gap = (at[other] - at[one]) / apart
            if not ROW_GAP[0] * size <= gap <= ROW_GAP[1] * size:
                continue
            for before in range(PANEL_ROWS - apart):
                rows_there, off = [], 0.0
                for k in range(-before, PANEL_ROWS - before):
                    near = min(often, key=lambda p: abs(at[p] - at[one] - k * gap))
                    away = abs(at[near] - at[one] - k * gap)
                    if away <= ROW_OFF * size:
                        rows_there.append(near)
                        off += away
                best = max(best, (sum(len(lines[p]) for p in rows_there), -off, rows_there))
    return best[2] or sorted(often, key=lambda p: -len(lines[p]))[:PANEL_ROWS]


def read(frames, sides: dict[str, list[str]], people: dict[str, list[dict]], kit: PanelKit, text_reader,
         with_icons: bool, allowed: set[str] | None = None) -> dict:
    """frames: (second, frame) of play, any iterable (one frame is held at a time); sides: side -> its heroes' ids;
    people: side -> that team's players; allowed: the spells the game's patch has, None for every one. Returns
    {players: [{side, heroId, playerId, text, votes}], spells, emblems: [{side, heroId, id, name, votes}], frames,
    notes}."""
    seen = used = 0
    read_rows: dict[str, list[tuple[int, Row, dict]]] = {side: [] for side in sides}
    for _, frame in frames:
        seen += 1
        lines = {side: name_lines(frame, side, text_reader) for side in ("BLUE", "RED")}
        found = []
        for side, hero_ids in sides.items():
            names = with_opposite(lines[side], lines["RED" if side == "BLUE" else "BLUE"], frame.shape[1])
            found += rows(frame, side, hero_ids, kit, names)
        used += bool(found)
        size = int(np.median([r.size for r in found])) if found else None
        for r in found:
            read_rows[r.side].append((seen, r, icons_of(frame, r, kit, size, allowed) if with_icons else {}))
    notes = [f"observer panel: rows read on {used} of {seen} frames, {sum(map(len, read_rows.values()))} rows"]

    out_players = []
    spells = {across: defaultdict(Counter) for across in SPELL_PLACES}
    parts = defaultdict(list)
    shown = {across: defaultdict(list) for across in SPELL_PLACES}
    for side, hero_ids in sides.items():
        places = places_of([r for _, r, _ in read_rows[side]])
        names, texts, fits, lines = defaultdict(Counter), defaultdict(Counter), defaultdict(list), defaultdict(list)
        for place, (_, r, _) in zip(places, read_rows[side]):
            texts[place].update([r.text] if r.text else [])
            fits[place].append(r.fits)
            lines[place].append(r.line)
            player, _ = player_of(r.text, people.get(side) or [])
            if player:
                names[place][player["id"]] += 1
        size = float(np.median([r.size for _, r, _ in read_rows[side]])) if places else 0.0
        heroes = arranged({place: fits[place] for place in panel_rows(lines, size)}, hero_ids)
        named = {place: _decided(names[place]) for place in heroes}
        mine = Counter(player for player, _ in named.values() if player)
        if any(n > 1 for n in mine.values()):
            notes.append(f"{side}: a player read on two heroes, both left out")
        for place, (player, n) in named.items():
            if player and mine[player] == 1:
                out_players.append({"side": side, "heroId": heroes[place], "playerId": player, "votes": n,
                                    "text": texts[place].most_common(1)[0][0]})

        missing = [kit.codes.get(h) or h for h in hero_ids
                   if not any(p["side"] == side and p["heroId"] == h for p in out_players)]
        if missing:
            heard = {kit.codes.get(hero) or hero: texts[place].most_common(1)[0][0] for place, hero in heroes.items()
                     if texts[place]}
            notes.append(f"{side}: no player for {', '.join(missing)}"
                         + (f" (read {heard})" if any(m in heard for m in missing) else ""))

        for place, (moment, _, icons) in zip(places, read_rows[side]):
            if place not in heroes or not icons:
                continue
            key = (side, heroes[place])
            for across, ranked in icons["spells"].items():
                shown[across][moment].append(_lead(ranked))
                spell = spell_of(ranked)
                if spell:
                    spells[across][key][spell] += 1
            if "around" in icons:
                parts[key].append(icons["around"])

    place = place_of({across: [float(np.mean(v)) for v in moments.values()] for across, moments in shown.items()})
    if with_icons and used and place is None:
        notes.append("no spells: no icon stands out at a known place of the panel")
    out = {"players": out_players, "spells": [], "emblems": [], "frames": used, "notes": notes}
    for (side, hero), counter in spells.get(place, {}).items():
        spell, n = _decided(counter)
        if spell:
            out["spells"].append({"side": side, "heroId": hero, "id": spell, "name": kit.names.get(spell), "votes": n})

    for (side, hero), (emblem, n) in emblems_of(parts, kit).items():
        out["emblems"].append({"side": side, "heroId": hero, "id": emblem, "name": kit.names.get(emblem), "votes": n})
    return out
