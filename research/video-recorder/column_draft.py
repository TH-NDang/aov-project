"""Ban and pick of a game whose broadcast draws the draft in two columns down the edges of the picture, blue team on the
left: the broadcasts of 2020 and 2021 seen (Vietnam's DTDV, Thailand's RPL).

Each column holds a team's five pick rows, filled from the top in pick order. A row shows its player's name ("HEV KA",
"DTN.NTNz") until the pick, then the hero's art at the outer edge and the hero's name written over the player's. The
bans are heads in circles beside a "BAN" label: two at the top (first phase) and two between the third and the fourth
row (second phase), towards the middle of the picture (Vietnam) or towards its edge (Thailand).

The names are read as text on each frame of the draft. A pick's turn is the first frame its name shows in its row; two
picks of a double pick shown on the same frame take the row order. A hero shown in a row and replaced there was hovered
and given up. Once every pick shows, the players of a team swap heroes: the heroes keep their turns and take the player
of their new row. The ban circles are named once, on the last frame showing both ban lines, against every hero's head
in colour at a few zooms (the circle shows the middle of the head enlarged), then timed on the earlier frames.
"""

from __future__ import annotations

import re
from collections import defaultdict
from dataclasses import dataclass, field
from difflib import SequenceMatcher

import cv2
import numpy as np

import hero_names
from draft import TURNS
from observer_panel import player_of

# Each column stays within this share of the picture's width from its edge.
STRIP = 0.25
TEXT_SCALE = 1.5
LETTERS = re.compile(r"[^\W\d_]", re.UNICODE)
# A hero's name matched loosely: how alike, and by how much the best must beat the next.
NAME_SCORE = 0.8
NAME_MARGIN = 0.08
# The player's line under a hero's name, in line heights.
PLAYER_BELOW = 2.4
# The ban heads, in circles on one side of each ban label: the circles' radius as shares of the picture's height, how
# far from the label they reach (share of the width), how much of a circle is compared (its rim is drawn over the head,
# and a padlock over its foot below this many radii under the centre), the zooms a head is drawn at against the
# circle's size, how sure a head must be and by how much it must beat the next hero.
BAN_RADIUS = (0.026, 0.038)
BAN_REACH = 0.12
BAN_INNER = 0.78
BAN_LOCK = 0.45
BAN_ZOOMS = (1.0, 1.15, 1.3, 1.5, 1.7)
BAN_SCORE = 0.8
BAN_MARGIN = 0.15
# A frame is a draft frame when each column shows a ban label and at least this many names of the game.
NAMED = 2


@dataclass
class Line:
    side: str
    text: str
    x: int
    y: int
    w: int
    h: int

    @property
    def cy(self) -> float:
        return self.y + self.h / 2


@dataclass
class Circle:
    """A ban circle: its centre and radius in frame pixels, the square inside it and the square around it."""
    x: int
    y: int
    r: int
    crop: np.ndarray
    whole: np.ndarray


@dataclass
class BanLine:
    """The circles beside one ban label, the circle next to the label first."""
    y: float
    circles: list[Circle]


@dataclass
class Frame:
    """What the reader keeps of one draft frame: its text lines, the ban lines of each side from the top, and whether
    it names the game (its heroes or players, see is_draft)."""
    t: float
    lines: list[Line]
    bans: dict[str, list[BanLine]] = field(default_factory=dict)
    named: bool = True


def lines_of(frame, text_reader) -> list[Line]:
    """The text lines of the two columns, in frame pixels, each once."""
    h, w = frame.shape[:2]
    out: list[Line] = []
    for side, x0, x1 in (("BLUE", 0, int(STRIP * w)), ("RED", w - int(STRIP * w), w)):
        area = cv2.resize(frame[:, x0:x1], None, fx=TEXT_SCALE, fy=TEXT_SCALE, interpolation=cv2.INTER_CUBIC)
        for line in text_reader.lines(area):
            text = line.text.strip()
            if not text:
                continue
            lx, ly, lw, lh = (int(v / TEXT_SCALE) for v in line.box)
            new = Line(side, text, lx + x0, ly, lw, lh)
            if any(o.side == side and _plain(o.text) == _plain(text) and abs(o.cy - new.cy) < 0.6 * max(o.h, new.h)
                   for o in out):
                continue
            out.append(new)
    return out


def _plain(text: str) -> str:
    return hero_names.compact(text)


def is_ban_label(line: Line) -> bool:
    return "ban" in _plain(line.text)


class Heroes:
    """Hero names as the broadcast writes them, against the catalogue: exactly (accents, case and spacing folded),
    else loosely, the game's own heroes first."""

    def __init__(self, names: hero_names.Names, heroes: list[dict]):
        self.names = names
        self.compact: dict[str, str] = {}
        for h in heroes:
            for n in (h.get("name"), h.get("code"), *(h.get("former") or [])):
                if n:
                    self.compact.setdefault(_plain(n), h["id"])

    def of(self, text: str, own: set[str] | None = None) -> str | None:
        got = _plain(text)
        if len(got) < 3:
            return None
        exact = self.compact.get(got)
        if exact:
            return exact
        for pool, least in ((own or set(), NAME_SCORE - 0.08), (None, NAME_SCORE)):
            scored = sorted(((SequenceMatcher(None, got, name, autojunk=False).ratio(), hero)
                             for name, hero in self.compact.items() if pool is None or hero in pool),
                            key=lambda s: -s[0])
            if not scored:
                continue
            best = scored[0]
            rival = next((s for s in scored[1:] if s[1] != best[1]), (0.0, None))
            if best[0] >= least and best[0] - rival[0] >= NAME_MARGIN:
                return best[1]
        return None


def has_ban_labels(lines: list[Line]) -> bool:
    """Both columns show a ban label: a draft frame, or a frame like one."""
    return all(any(ln.side == side and is_ban_label(ln) for ln in lines) for side in ("BLUE", "RED"))


def is_draft(lines: list[Line], heroes: Heroes, people: list[dict]) -> bool:
    """Both columns show a ban label and names of the game: its players or heroes."""
    if not has_ban_labels(lines):
        return False
    for side in ("BLUE", "RED"):
        mine = [ln for ln in lines if ln.side == side]
        named = sum(1 for ln in mine if not is_ban_label(ln) and LETTERS.search(ln.text)
                    and (heroes.of(ln.text) or (people and player_of(ln.text, people)[0])))
        if named < NAMED:
            return False
    return True


def draft_run(frames: list[Frame], gap: float) -> list[Frame]:
    """The draft among frames that show ban labels, in time order: the last run of them, no two more than gap seconds
    apart, that holds a frame naming the game. Its first frames name nothing yet when the players' names on the
    broadcast are not the ones the rosters keep (Thailand 2021) and no hero is picked."""
    runs: list[list[Frame]] = []
    for f in frames:
        if runs and f.t - runs[-1][-1].t <= gap:
            runs[-1].append(f)
        else:
            runs.append([f])
    named = [run for run in runs if any(f.named for f in run)]
    return named[-1] if named else []


def _label_middle(group: list[Line]) -> float:
    """The middle of a ban label's words. A circle beside the label is sometimes read into its line, as a sign before
    or after it ("(3) BAN") or as room the line takes without a sign: the letters' share of the line stands in for
    their place, and the narrowest read of the label counts."""
    spans = []
    for line in group:
        letters = [i for i, ch in enumerate(line.text) if ch.isalpha()]
        n = len(line.text)
        if letters:
            spans.append((line.x + line.w * letters[0] / n, line.x + line.w * (letters[-1] + 1) / n))
        else:
            spans.append((line.x, line.x + line.w))
    left, right = min(spans, key=lambda s: s[1] - s[0])
    return (left + right) / 2


def ban_lines(frame, lines: list[Line]) -> dict[str, list[BanLine]]:
    """The ban lines of each side from the top: the circles beside each ban label (a label read twice counts once)."""
    h, w = frame.shape[:2]
    grey = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    low, high = (int(share * h) for share in BAN_RADIUS)
    out: dict[str, list[BanLine]] = {}
    for side in ("BLUE", "RED"):
        groups: list[list[Line]] = []
        for ln in sorted((ln for ln in lines if ln.side == side and is_ban_label(ln)), key=lambda ln: ln.cy):
            if groups and abs(ln.cy - groups[-1][0].cy) < 0.05 * h:
                groups[-1].append(ln)
            else:
                groups.append([ln])
        found = []
        for group in groups:
            middle = _label_middle(group)
            cy = sum(ln.cy for ln in group) / len(group)
            y0, y1 = max(0, int(cy) - 2 * high), min(h, int(cy) + 2 * high)
            reach = max(ln.w for ln in group) // 2 + int(BAN_REACH * w)
            x0, x1 = max(0, int(middle) - reach), min(w, int(middle) + reach)
            got = cv2.HoughCircles(grey[y0:y1, x0:x1], cv2.HOUGH_GRADIENT, dp=1, minDist=2 * low, param1=120,
                                   param2=25, minRadius=low, maxRadius=high)
            beside: dict[bool, list[Circle]] = {True: [], False: []}
            for cx, ccy, r in ([] if got is None else got[0]):
                cx, ccy, r = int(cx) + x0, int(ccy) + y0, int(r)
                inner = int(BAN_INNER * r)
                if abs(ccy - cy) > high or ccy - r < 0 or cx - r < 0 or ccy + r > h or cx + r > w:
                    continue
                crop = frame[ccy - inner:ccy + inner, cx - inner:cx + inner].copy()
                beside[cx < middle].append(Circle(cx, ccy, r, crop, frame[ccy - r:ccy + r, cx - r:cx + r].copy()))
            # The circles sit on one side of the label: towards the middle (Vietnam 2020) or the edge (Thailand 2021).
            circles = max(beside.values(), key=len)
            circles.sort(key=lambda c: abs(c.x - middle))
            found.append(BanLine(cy, circles[:2]))
        out[side] = found
    return out


class BanHeads:
    """The heroes' heads in colour, drawn at a few zooms around a ban circle's size: the circle shows the middle of
    the head, a little enlarged."""

    def __init__(self, heads: dict[str, list]):
        self.heads = heads
        self._zoomed: dict = {}

    def _pictures(self, hero: str, r: int) -> list:
        key = (hero, r)
        if key not in self._zoomed:
            self._zoomed[key] = [cv2.resize(pic, (round(z * 2 * r),) * 2, interpolation=cv2.INTER_AREA)
                                 for pic, _ in self.heads.get(hero) or [] for z in BAN_ZOOMS]
        return self._zoomed[key]

    @staticmethod
    def _mask(circle: Circle):
        side = circle.crop.shape[0]
        inner = side // 2
        mask = np.zeros((side, side), np.uint8)
        cv2.circle(mask, (inner, inner), inner, 255, -1)
        mask[inner + int(BAN_LOCK * circle.r):, :] = 0
        return cv2.merge([mask] * 3)

    def score(self, circle: Circle, hero: str) -> float:
        """How alike the circle is to the hero's head at its best zoom and place."""
        mask = self._mask(circle)
        best = -1.0
        for big in self._pictures(hero, circle.r):
            if big.shape[0] < circle.crop.shape[0]:
                continue
            scores = np.nan_to_num(cv2.matchTemplate(big, circle.crop, cv2.TM_CCOEFF_NORMED, mask=mask), nan=-1.0,
                                   posinf=-1.0, neginf=-1.0)
            best = max(best, float(scores.max()))
        return best

    def name(self, circle: Circle, candidates) -> tuple[str | None, float, float]:
        """The hero in the circle when sure, with its score and the next hero's: (None, ...) when not."""
        scored = sorted(((self.score(circle, hero), hero) for hero in candidates), reverse=True)
        if not scored:
            return None, -1.0, -1.0
        best, hero = scored[0]
        rival = scored[1][0] if len(scored) > 1 else -1.0
        if best < BAN_SCORE or best - rival < BAN_MARGIN:
            return None, best, rival
        return hero, best, rival


@dataclass
class Read:
    turns: list[dict] = field(default_factory=list)
    startSecond: float | None = None
    lockedSecond: float | None = None
    cards: list[dict] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)
    # The ban circles no hero was sure for: {side, phase, slot, picture (the square around the circle)}, for the
    # owner to name.
    unclear: list[dict] = field(default_factory=list)


def _rows(frame: Frame, side: str, heroes: Heroes, own: set[str]):
    """The picks a column shows: [(hero, y of the row, player line or None)]. A row is placed by its hero's name, which
    the broadcast writes at the same height whatever the hero; its player is the next line under it that holds a word
    (bits of a line read twice are left out)."""
    mine = sorted((ln for ln in frame.lines if ln.side == side and not is_ban_label(ln)), key=lambda ln: ln.cy)
    out = []
    for ln in mine:
        hero = heroes.of(ln.text, own)
        if not hero:
            continue
        below = [o for o in mine if o is not ln and 0.6 * ln.h <= o.cy - ln.cy <= PLAYER_BELOW * ln.h
                 and len(LETTERS.findall(o.text)) >= 3 and not heroes.of(o.text, own)]
        out.append((hero, ln.cy, below[0] if below else None))
    return out


def read(frames: list[Frame], heroes: Heroes, bans: BanHeads, content: dict, people: dict[str, list[dict]],
         height: int, ban_candidates: list[str]) -> Read:
    """frames: the draft frames in time order. content: the game's record with hero ids, whose picks are preferred
    when a name reads loosely. people: each team's players by side. ban_candidates: the heroes a ban may be (all
    heroes when the record has no ban); the game's picks are left out."""
    r = Read()
    if not frames:
        r.notes.append("no draft frame in two columns")
        return r
    r.startSecond = frames[0].t
    own = {side["side"]: {(p.get("hero") or {}).get("id") for p in side.get("participants") or []} - {None}
           for side in content.get("sides") or []}
    picks: dict[str, dict] = {"BLUE": {}, "RED": {}}
    first: dict[tuple[str, str], float] = {}
    player_lines: dict[tuple[str, str], Line] = {}
    full_at = None
    for f in frames:
        count = 0
        for side in ("BLUE", "RED"):
            rows = _rows(f, side, heroes, own.get(side, set()))
            count += len(rows)
            for hero, y, player in rows:
                key = (side, hero)
                if full_at is not None:
                    # After the last pick the players of a team swap heroes: the rows and their players follow.
                    if hero in picks[side]:
                        picks[side][hero] = y
                        if player is not None:
                            player_lines[key] = player
                    continue
                # A row keeps the last hero it shows; another hero shown in the same row before was hovered.
                for other, oy in list(picks[side].items()):
                    if other != hero and abs(oy - y) < 0.02 * height:
                        del picks[side][other]
                        first.pop((side, other), None)
                picks[side][hero] = y
                first.setdefault(key, f.t)
                if player is not None:
                    player_lines[key] = player
        if count >= 10 and full_at is None:
            full_at = f.t
    r.lockedSecond = full_at if full_at is not None else frames[-1].t
    order: dict[str, list[str]] = {}
    for side in ("BLUE", "RED"):
        chosen = sorted(picks[side], key=lambda h: (first[(side, h)], picks[side][h]))
        if len(chosen) > 5:
            r.notes.append(f"PICK {side}: {len(chosen)} heroes named, the first five kept")
            chosen = chosen[:5]
        elif len(chosen) < 5:
            r.notes.append(f"PICK {side}: {len(chosen)} of 5 read")
        order[side] = chosen
        rows = sorted(chosen, key=lambda h: picks[side][h])
        for place, hero in enumerate(rows):
            line = player_lines.get((side, hero))
            card = {"hero": hero, "side": side, "place": place, "y": round(picks[side][hero])}
            if line is not None:
                card["text"] = line.text
                player, score = player_of(line.text, people.get(side) or [])
                if player is not None:
                    card.update(playerId=player["id"], score=round(score, 2))
            r.cards.append(card)

    picked = {hero for side in order.values() for hero in side} | {hero for mine in own.values() for hero in mine}
    phase, ban_first = _bans(frames, bans, [h for h in ban_candidates if h not in picked], height, r)
    nth: dict[tuple[str, str], int] = defaultdict(int)
    for number, (kind, side) in enumerate(TURNS, start=1):
        k = nth[(kind, side)]
        nth[(kind, side)] += 1
        if kind == "PICK":
            hero = order[side][k] if k < len(order[side]) else None
            at = first.get((side, hero)) if hero else None
        else:
            band, slot = (0, k) if k < 2 else (1, k - 2)
            mine = phase.get((side, band)) or []
            hero = mine[slot] if slot < len(mine) else None
            at = ban_first.get((side, hero)) if hero else None
        r.turns.append({"order": number, "kind": kind, "side": side, "hero": hero,
                        "atSecond": round(at) if at is not None else None})
    return r


def _bans(frames: list[Frame], bans: BanHeads, candidates: list[str], height: int, r: Read):
    """Each side's bans of each phase in turn order, and when each first showed. The circles are named on the last
    frame that shows both ban lines of the side, then timed on the frames before; a team's two bans of a phase come in
    the order they showed, the circle next to the label first when they showed together."""
    phase: dict[tuple[str, int], list[str]] = {}
    ban_first: dict[tuple[str, str], float] = {}
    for side in ("BLUE", "RED"):
        last = next((f for f in reversed(frames) if len(f.bans.get(side) or []) >= 2), None) \
            or next((f for f in reversed(frames) if f.bans.get(side)), None)
        if last is None:
            r.notes.append(f"BAN {side}: no ban label read")
            continue
        lines = last.bans[side][:2]
        if len(lines) < 2:
            r.notes.append(f"BAN {side}: one ban line read")
        named: dict[str, tuple[float, int, int]] = {}
        for k, line in enumerate(lines):
            number = k if len(lines) == 2 else (0 if line.y < 0.4 * height else 1)
            for slot, circle in enumerate(line.circles):
                hero, score, rival = bans.name(circle, candidates)
                if hero is None:
                    r.notes.append(f"BAN {side}: circle {slot + 1} of phase {number + 1} unclear "
                                   f"({score:.2f} against {rival:.2f})")
                    r.unclear.append({"side": side, "phase": number, "slot": slot, "picture": circle.whole})
                    continue
                if hero in named and named[hero][0] >= score:
                    r.notes.append(f"BAN {side}: one head in two circles")
                    continue
                named[hero] = (score, number, slot)
                ban_first[(side, hero)] = _first_shown(frames, side, line, circle, hero, bans, height, last.t)
        for number in (0, 1):
            mine = [(ban_first[(side, hero)], slot, hero) for hero, (_, n, slot) in named.items() if n == number]
            phase[(side, number)] = [hero for _, _, hero in sorted(mine)]
        if len(named) < 4:
            r.notes.append(f"BAN {side}: {len(named)} of 4 read")
    return phase, ban_first


def _first_shown(frames: list[Frame], side: str, line: BanLine, circle: Circle, hero: str, bans: BanHeads,
                 height: int, last: float) -> float:
    """The first frame whose circle at that place shows the hero."""
    for f in frames:
        for other in f.bans.get(side) or []:
            if abs(other.y - line.y) > 0.05 * height:
                continue
            if any(abs(c.x - circle.x) < circle.r and bans.score(c, hero) >= BAN_SCORE for c in other.circles):
                return f.t
    return last
