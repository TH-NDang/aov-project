"""The screens of the Arena of Valor International Championship of 2026, read at their fixed places.

Its broadcast draws everything its own way, so the readers made for the other broadcasts find little in it:

- The draft is a strip of ten cards along the bottom, over the player cameras: each card shows its player's photo until
  the pick, then the art of the hero's portrait. The bans stand above it, four a team: in colour while being chosen,
  then grey and crossed out. Picks fill a team's cards from the outer edge; after the last one the cards are put in lane
  order, top at the outer edge.
- Between the draft and the game two screens take turns, with one panel a player in lane order, blue row over red: one
  shows the five emblems of each player, the other their arcana, as the stats of each kind in English.
- During play a board along the bottom has one row a player in lane order: spell, main emblem, items, score and gold,
  name and hero head, both teams mirrored about the middle.

The DTDV (national league) broadcast of the 2026 Winter season draws three boards of play of its own over the season,
read the same way at their own places (DTDV_BOARD, DTDV_MIDDLE_BOARD, DTDV_BIG_BOARD).

Places are measured on 1920x1080 frames, the size the recorder fetches.
"""

from __future__ import annotations

import os
import re
from collections import Counter, defaultdict
from dataclasses import dataclass
from difflib import SequenceMatcher
from itertools import permutations, product

import cv2
import numpy as np

import catalog
import draft
import kept_pictures
import observer_panel
from observer_panel import HEAD_EDGE, HEAD_MARGIN, HEAD_SCORE, ICON_EDGE, ICON_MARGIN, ICON_SCORE

NAME = "AIC26"
FROM_YEAR = 2026
SIDES = ("BLUE", "RED")


def _team_colour(pixels, side: str):
    """Which pixels are the team's own colour, as the broadcast draws its frames."""
    p = pixels.astype(np.int16)
    b, g, r = p[..., 0], p[..., 1], p[..., 2]
    if side == "BLUE":
        return (b > 190) & (b - r > 90) & (b - g > 90)
    return (r > 190) & (r - g > 140) & (r - b > 110)


def _decided(votes: Counter, least: int = 2):
    """The value most votes agree on, None when they are too few or split."""
    if not votes:
        return None
    top, n = votes.most_common(1)[0]
    return top if n >= least and n >= observer_panel.MAJORITY * sum(votes.values()) else None


# ---------------------------------------------------------------------------------------------------------------- draft

# The cards, the outer one of each team first, and the part of a card that is art alone (clear of the lane mark at its
# top left and of the name written up its left edge).
CARD_LEFT = {"BLUE": (10, 174, 338, 502, 666), "RED": (1750, 1586, 1422, 1258, 1094)}
CARD_TOP, CARD_WIDTH, CARD_HEIGHT = 822, 160, 248
ART = (45, 36, 108, 120)
# The ban slots, in the order they fill, and their side.
BAN_LEFT = {"BLUE": (10, 90, 170, 250), "RED": (1840, 1760, 1680, 1600)}
BAN_TOP, BAN_SIDE = 730, 70
# Widths a portrait is drawn at on a card, halved as the cards are compared at half size; a card shows the hero whose
# portrait fits it this well and clearly better than any other.
CARD_WIDTHS = range(65, 131, 5)
CARD_SCORE, CARD_MARGIN = 0.7, 0.12
# A ban picture shows a little more than the portrait, so parts of it (x, y, width, height) are looked for in the top of
# the portrait, at these widths; its cross is left out of the comparison.
BAN_WIDTHS = range(44, 132, 4)
BAN_PARTS = ((6, 6, 46, 46), (18, 6, 46, 46), (12, 14, 46, 46), (5, 5, 60, 46), (24, 10, 40, 50), (5, 5, 60, 60))
BAN_SCORE = 0.66
BAN_TOP_SHARE = 0.75
CROSS = 4
# A ban slot shows its final picture when it is this like it.
SAME_PICTURE = 0.9
# A card that changes less than this a point (of 255) from one frame to the next shows the same.
SAME_CARD = 2.0
# When fewer cards than this show a hero of the record, they are compared with every hero: the game may be another one.
RECORD_CARDS = 5


def is_draft(frame) -> bool:
    """Whether the frame shows the draft strip: the outer edges of its ten cards drawn in the teams' colours."""
    good = 0
    for side in SIDES:
        for left in CARD_LEFT[side]:
            edge = _team_colour(frame[CARD_TOP:CARD_TOP + CARD_HEIGHT, left - 1:left + 4], side)
            good += edge.mean(axis=0).max() >= 0.8
    return bool(good >= 9)


@dataclass
class Strip:
    """What is kept of one frame of the draft: the art of the cards, at half size, and the grey ban pictures, each team
    from its first place on."""
    second: float
    cards: dict
    bans: dict


def strip_of(second: float, frame) -> Strip:
    ax, ay, aw, ah = ART
    cards = {side: [cv2.resize(frame[CARD_TOP + ay:CARD_TOP + ay + ah, left + ax:left + ax + aw], (aw // 2, ah // 2),
                               interpolation=cv2.INTER_AREA) for left in CARD_LEFT[side]] for side in SIDES}
    bans = {side: [cv2.cvtColor(frame[BAN_TOP:BAN_TOP + BAN_SIDE, left:left + BAN_SIDE], cv2.COLOR_BGR2GRAY)
                   for left in BAN_LEFT[side]] for side in SIDES}
    return Strip(second, cards, bans)


class Portraits:
    """The heroes' portraits, as the cards and the bans show them."""

    def __init__(self, things: list[dict]):
        self.urls = {t["id"]: t["portrait"] for t in things if t["kind"] == "hero" and t.get("portrait")}
        self._cards: dict = {}
        self._bans: dict = {}

    def _sized(self, hero: str, kept: dict, widths, flag):
        if hero not in kept:
            url = self.urls.get(hero)
            picture = cv2.imdecode(np.frombuffer(catalog.icon_fetch(url), np.uint8), flag) if url else None
            kept[hero] = [] if picture is None else [
                cv2.resize(picture, (w, round(picture.shape[0] * w / picture.shape[1])), interpolation=cv2.INTER_AREA)
                for w in widths]
        return kept[hero]

    def card(self, hero: str) -> list:
        return self._sized(hero, self._cards, CARD_WIDTHS, cv2.IMREAD_COLOR)

    def ban(self, hero: str) -> list:
        return self._sized(hero, self._bans, BAN_WIDTHS, cv2.IMREAD_GRAYSCALE)


def card_hero(art, heroes: list[str], portraits: Portraits) -> str | None:
    """The hero whose portrait the card shows, None for a player's photo or a hero that is none of these."""
    scored = []
    for hero in heroes:
        best = max((float(cv2.matchTemplate(p, art, cv2.TM_CCOEFF_NORMED).max()) for p in portraits.card(hero)
                    if p.shape[0] >= art.shape[0] and p.shape[1] >= art.shape[1]), default=-1.0)
        scored.append((best, hero))
    scored.sort(reverse=True)
    if not scored or scored[0][0] < CARD_SCORE or len(scored) > 1 and scored[0][0] - scored[1][0] < CARD_MARGIN:
        return None
    return scored[0][1]


def _ban_score(picture, hero: str, portraits: Portraits) -> float:
    yy, xx = np.mgrid[0:BAN_SIDE, 0:BAN_SIDE]
    clear = ((abs(yy - xx) > CROSS) & (abs(yy + xx - BAN_SIDE + 1) > CROSS)).astype(np.float32)
    best = -1.0
    for portrait in portraits.ban(hero):
        for x, y, w, h in BAN_PARTS:
            top = portrait[:max(h, int(portrait.shape[0] * BAN_TOP_SHARE))]
            if top.shape[0] < h or top.shape[1] < w:
                continue
            scores = cv2.matchTemplate(top, picture[y:y + h, x:x + w], cv2.TM_CCOEFF_NORMED,
                                       mask=clear[y:y + h, x:x + w])
            best = max(best, float(np.nan_to_num(scores, nan=-1.0, posinf=-1.0, neginf=-1.0).max()))
    return best


def ban_heroes(pictures: list, heroes: list[str], portraits: Portraits) -> list[str | None]:
    """The hero of each ban picture of one team among the team's recorded bans: the pairing that fits best in all,
    without the pairs that do not fit."""
    if not heroes:
        return [None] * len(pictures)
    score = {(k, h): _ban_score(p, h, portraits) for k, p in enumerate(pictures) for h in heroes}
    options = list(heroes) + [None] * max(0, len(pictures) - len(heroes))
    best = max(permutations(options, len(pictures)),
               key=lambda way: sum(score[(k, h)] for k, h in enumerate(way) if h))
    return [h if h and score[(k, h)] >= BAN_SCORE else None for k, h in enumerate(best)]


def shown_heroes(arts: list, heroes: list[str], portraits: Portraits) -> list[str | None]:
    """The hero one card shows on each frame; a card that looks the same as on the frame before shows the same hero."""
    out: list[str | None] = []
    for n, art in enumerate(arts):
        same = n and float(np.abs(art.astype(np.int16) - arts[n - 1].astype(np.int16)).mean()) < SAME_CARD
        out.append(out[-1] if same else card_hero(art, heroes, portraits))
    return out


def _alike(a, b) -> float:
    return float(cv2.matchTemplate(a, b, cv2.TM_CCOEFF_NORMED)[0, 0])


def picked(shown: list[list[str | None]], mine: list[str]) -> tuple[list[str | None], int]:
    """The team's picks in order, from the heroes its five cards show on each frame, and the frame that shows them all.

    Picks fill the cards in order and only once the draft is over are the cards put in lane order: the first frame with
    all five heroes of the team, the same on the next frame, is the order they were picked in. When no frame has all
    five, the first one with the most does."""
    def heroes(row):
        own = [h if h in mine else None for h in row]
        return [h if h and own.count(h) == 1 else None for h in own]

    rows = [heroes(r) for r in shown]
    known = [sum(1 for h in r if h) for r in rows]
    most = max(known, default=0)
    if not most:
        return [None] * 5, 0
    full = [n for n, k in enumerate(known) if k == most]
    steady = next((n for n in full if n + 1 < len(rows) and rows[n + 1] == rows[n]), full[0])
    return rows[steady], steady


def read_draft(strips: list[Strip], content: dict, portraits: Portraits) -> draft.Draft:
    """The draft from the frames of its strip, in time order."""
    d = draft.Draft()
    if not strips:
        d.notes.append("no draft strip")
        return d
    d.startSecond, d.lockedSecond = strips[0].second, strips[-1].second
    own = {side: [h for h in draft.pool_of(content, "PICK", side) if h] for side in SIDES}
    everyone = own["BLUE"] + own["RED"]
    heroes: dict[tuple[str, str], list[str | None]] = {}
    seconds: dict[tuple[str, str], list[float | None]] = {}
    last_rows: dict[str, list[str | None]] = {}
    for side in SIDES:
        columns = [shown_heroes([s.cards[side][k] for s in strips], everyone, portraits) for k in range(5)]
        shown = [list(row) for row in zip(*columns)]
        order, full = picked(shown, own[side])
        at = []
        for place, hero in enumerate(order):
            first = None
            missed = 0
            for n in range(full, -1, -1):
                if hero and shown[n][place] == hero:
                    first, missed = n, 0
                elif first is not None:
                    missed += 1
                    if missed > 3:
                        break
            at.append(strips[first].second if first is not None else None)
        heroes[("PICK", side)], seconds[("PICK", side)] = order, at
        # The cards at the end, in lane order: what most of the last frames show on each.
        last_rows[side] = [(Counter(h for h in (row[k] for row in shown[-3:]) if h).most_common(1) or [(None, 0)])[0][0]
                           for k in range(5)]
        pictures = strips[-1].bans[side]
        bans = ban_heroes(pictures, [h for h in draft.pool_of(content, "BAN", side) if h], portraits)
        heroes[("BAN", side)] = bans
        seconds[("BAN", side)] = [
            next((s.second for s in strips if _alike(s.bans[side][k], picture) >= SAME_PICTURE), None) if hero else None
            for k, (hero, picture) in enumerate(zip(bans, pictures))]
        for kind, want in (("BAN", 4), ("PICK", 5)):
            got = sum(1 for h in heroes[(kind, side)] if h)
            if got < want:
                d.notes.append(f"{kind} {side}: {got} of {want} read")
    nth: Counter = Counter()
    for order, (kind, side) in enumerate(draft.TURNS, start=1):
        k = nth[(kind, side)]
        nth[(kind, side)] += 1
        hero, second = heroes[(kind, side)][k], seconds[(kind, side)][k]
        d.turns.append({"order": order, "kind": kind, "side": side, "hero": hero,
                        "atSecond": round(second) if hero and second is not None else None})
    dropped = draft.drop_out_of_order(d.turns)
    if dropped:
        d.notes.append(f"{dropped} turn seconds out of turn order left out")
    for side in SIDES:
        for place, (left, hero) in enumerate(zip(CARD_LEFT[side], last_rows[side])):
            d.cards.append({"hero": hero, "side": side, "place": place, "x": left + CARD_WIDTH // 2,
                            "box": [left + ART[0], CARD_TOP + ART[1], ART[2], ART[2]]})
    d.cards.sort(key=lambda c: c["x"])
    if sum(1 for c in d.cards if c["hero"]) < RECORD_CARDS:
        every = list(portraits.urls)
        for c in d.cards:
            c["hero"] = card_hero(strips[-1].cards[c["side"]][c["place"]], every, portraits)
        d.notes.append("few cards show heroes of the record: compared with every hero")
    return d


# ------------------------------------------------------------------------------------------------------------- loadouts

PANEL_LEFT = tuple(58 + round(367.5 * k) for k in range(5))
PANEL_WIDTH = 336
# Top of each team's row of panels, and where in a panel its bottom edge is drawn in the team's colour.
PANEL_TOP = {"BLUE": 172, "RED": 667}
PANEL_HEIGHT = 344
PANEL_EDGE = (330, 344)
# The line of the emblem screen between a player's camera and the emblems.
EMBLEM_LINE = (180, 186)
# Emblem places in a panel: centre and the sizes the icon is drawn at. The two above are the main branch's, tier 1 then
# tier 2; the two below those of the other branches.
EMBLEM_PLACES = {"main": (167, 265, range(116, 157, 4)), "one": (66, 231, (54, 58, 62, 66, 70)),
                 "two": (268, 231, (54, 58, 62, 66, 70)), "left": (71, 300, (44, 48, 52, 56, 60)),
                 "right": (264, 299, (44, 48, 52, 56, 60))}
EMBLEM_SCORE, EMBLEM_MARGIN = 0.72, 0.1
MAIN_SCORE, MAIN_MARGIN = 0.5, 0.1
# The hero head at the top right of a panel of the arcana screen: left, top and side of the area, and its sizes.
PANEL_HEAD = (280, -6, 64, (44, 46, 48, 50, 52))
# The arcana of a panel stand in three rows, one a colour; these are the heights between them. A row lists its kinds
# side by side: their texts start this far from the panel's left edge, one this far from the next.
COLOURS = ("RED", "GREEN", "PURPLE")
ROW_ENDS = (165, 255)
HEADER = 45
TEXT_LEFT, TEXT_STEP, KINDS = 16, 105, 3
# The stats of a kind stand about the middle of its row: when the lines read do not, one of them was missed.
TEXT_MIDDLE, TEXT_OFF = (115, 211, 307), 5
MISSED = "missed"
PAGE_SCALE = 2
# The count badge of the first kind of each row: centre, and how far the next row's is below. The digit stands right of
# the centre, after a small x; it is compared, enlarged, with the digits kept in aic_digits.png: their brightness above
# the badge's own.
BADGE = (50, 83, 96)
BADGE_HALF = (16, 14)
BADGE_ZOOM, BADGE_LEVEL, BADGE_SPAN = 4, 105, 150
# Place and side of a digit on the enlarged area, and how far about it is looked.
DIGIT_LEFT, DIGIT_TOP, DIGIT_SIDE, DIGIT_SLACK = 58, 34, 36, 8
DIGITS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "aic_digits.png")
# Counts are taken when their digits fit clearly better together than any other counts adding up to ten.
COUNT_MARGIN = 0.04
# Arcana of a colour a full page holds.
PER_COLOUR = 10
# The broadcast's English names of the stats, by the Wiki's stat keys.
STATS = {"physical-attack": ("Attack Damage",), "magic-attack": ("Ability Power",),
         "armor-penetration": ("Armor Pierce",), "magic-penetration": ("Magic Pierce",),
         "attack-speed": ("Attack Speed",), "critical-chance": ("Critical Chance",),
         "critical-damage": ("Critical Damage",), "max-health": ("Max HP",),
         "health-regen-per-five-seconds": ("HP Regen",), "armor": ("Armor",),
         "magic-defense": ("Magic Defense", "Magic Def", "Magic Armor"),
         "physical-lifesteal": ("Life Steal", "Lifesteal", "Life Drain"),
         "magic-lifesteal": ("Magic Life Steal", "Magic Lifesteal", "Spell Vamp", "Magic Drain"),
         "movement-speed": ("Movement Spd", "Movement Speed"),
         "cooldown-reduction": ("Cooldown Speed", "Cooldown Reduction", "Cooldown")}
# Likeness of the letters of a stat's name needed to read it.
LABEL_SCORE = 0.84


def is_loadout(frame) -> bool:
    """Whether the frame shows one of the two loadout screens: the bottom edges of the ten panels."""
    for side in SIDES:
        top = PANEL_TOP[side]
        band = _team_colour(frame[top + PANEL_EDGE[0]:top + PANEL_EDGE[1]], side)
        if any(band[:, x + 12:x + 320].mean(axis=1).max() < 0.8 for x in PANEL_LEFT):
            return False
    return True


def shows_emblems(frame) -> bool:
    """Whether a loadout screen is the one of the emblems: it draws a line under each player's camera."""
    good = 0
    for side in SIDES:
        top = PANEL_TOP[side]
        band = frame[top + EMBLEM_LINE[0]:top + EMBLEM_LINE[1]].astype(np.int16)
        strong = band[..., 0] - band[..., 2] if side == "BLUE" else band[..., 2] - band[..., 0]
        good += sum(1 for x in PANEL_LEFT if (strong[:, x + 12:x + 320] > 70).mean(axis=1).max() >= 0.8)
    return good >= 8


class EmblemKit:
    """The emblems of every tier, by place."""

    def __init__(self, things: list[dict]):
        self.by_id = {t["id"]: t for t in things if t["kind"] == "enchantment" and t.get("branch") and t["icons"]
                      and not t.get("retired")}
        self.pictures = {}
        for i, t in self.by_id.items():
            picture = observer_panel._picture(catalog.icon_fetch(t["icons"][0]))
            if picture is not None:
                self.pictures[i] = picture
        self._sized: dict = {}

    def of(self, tiers, branch: str | None = None, but: str | None = None) -> list[str]:
        return [i for i in self.pictures if self.by_id[i].get("tier") in tiers
                and (branch is None or self.by_id[i]["branch"] == branch)
                and (but is None or self.by_id[i]["branch"] != but)]

    def _template(self, emblem: str, size: int):
        key = (emblem, size)
        if key not in self._sized:
            picture, mask = self.pictures[emblem]
            cut = size // ICON_EDGE
            inner = slice(cut, size - cut)
            self._sized[key] = (
                cv2.resize(picture, (size, size), interpolation=cv2.INTER_AREA)[inner, inner],
                None if mask is None else (cv2.resize(mask, (size, size), interpolation=cv2.INTER_AREA)[inner, inner]
                                           >= 128).astype(np.float32))
        return self._sized[key]

    def read(self, frame, centre: tuple[int, int], sizes, emblems: list[str], score: float, margin: float):
        """The emblem at a place, None when none is clear."""
        pad = max(sizes) // 2 + 6
        x, y = centre
        area = frame[max(0, y - pad):y + pad, max(0, x - pad):x + pad]
        scored = []
        for emblem in emblems:
            best = -1.0
            for size in sizes:
                template, mask = self._template(emblem, size)
                if area.shape[0] < template.shape[0] or area.shape[1] < template.shape[1]:
                    continue
                scores = cv2.matchTemplate(area, template, cv2.TM_CCOEFF_NORMED, mask=mask)
                best = max(best, float(np.nan_to_num(scores, nan=-1.0, posinf=-1.0, neginf=-1.0).max()))
            scored.append((best, emblem))
        scored.sort(reverse=True)
        if not scored or scored[0][0] < score or len(scored) > 1 and scored[0][0] - scored[1][0] < margin:
            return None
        return scored[0][1]

    def panel(self, frame, left: int, top: int) -> dict[str, str]:
        """The emblems of one panel by place, those that are clear."""
        def look(place, emblems, score=EMBLEM_SCORE, margin=EMBLEM_MARGIN):
            x, y, sizes = EMBLEM_PLACES[place]
            return self.read(frame, (left + x, top + y), sizes, emblems, score, margin)

        out = {"one": look("one", self.of((1,))), "two": look("two", self.of((2,)))}
        branch = next((self.by_id[out[p]]["branch"] for p in ("one", "two") if out[p]), None)
        out["main"] = look("main", self.of((3,), branch), MAIN_SCORE, MAIN_MARGIN)
        for place in ("left", "right"):
            out[place] = look(place, self.of((1, 2), but=branch))
        return {p: e for p, e in out.items() if e}

    def set_of(self, places: dict[str, str]) -> list[dict] | None:
        """The emblems as a loadout's entries [{id, tier, branchCode, primary}], None when they break the rules of a
        set: three tiers of one branch, and two others of tiers 1 and 2 of one branch or of tier 1 of two."""
        primary = [places[p] for p in ("main", "one", "two") if p in places]
        second = [places[p] for p in ("left", "right") if p in places]
        by = self.by_id
        if not primary or len({by[e]["branch"] for e in primary}) != 1 or len(set(second)) != len(second):
            return None
        if any(by[e]["branch"] == by[primary[0]]["branch"] for e in second):
            return None
        if len(second) == 2:
            a, b = (by[e] for e in second)
            tiers = {a["tier"], b["tier"]}
            if tiers != ({1, 2} if a["branch"] == b["branch"] else {1}):
                return None
        return [{"id": e, "tier": by[e]["tier"], "branchCode": by[e]["branch"], "primary": e in primary}
                for e in primary + second]


class ArcanaKit:
    """The tier 3 arcana by colour and stats."""

    def __init__(self, things: list[dict]):
        self.by_stats = {(t["color"], frozenset(t["stats"])): t["id"] for t in things
                         if t["kind"] == "arcana" and t.get("tier") == 3 and t.get("stats")}


def labels_in(text: str) -> list[tuple[str, float]]:
    """The stats a line of text names, each with where in the line it starts (0 to 1): two kinds of arcana side by side
    may read as one line."""
    words = re.sub(r"(?<=[a-z])(?=[A-Z])", " ", text).split()
    starts, at = [], 0
    for w in words:
        starts.append(at)
        at += len(w) + 1
    out, i = [], 0
    while i < len(words):
        # The name that takes in the most letters: "Armor Pience" is no "Armor".
        best = (0.0, 0.0, None, 1)
        for n in (1, 2, 3):
            got = "".join(words[i:i + n]).lower()
            for key, labels in STATS.items():
                for label in labels:
                    name = label.replace(" ", "").lower()
                    score = SequenceMatcher(None, got, name, autojunk=False).ratio()
                    if score >= LABEL_SCORE:
                        best = max(best, (round(score * (len(got) + len(name)) / 2), score, key, n),
                                   key=lambda b: b[:2])
        _, _, key, used = best
        if key:
            out.append((key, starts[i] / max(1, at - 1)))
        i += used
    return out


def arcana_lines(lines) -> dict[str, dict[int, set[str]]]:
    """The stats of each kind of arcana of one panel, by colour and place in the row, from the lines of text read on the
    panel ((text, x, y, width, height) from the panel's top left). A kind with a line missed has MISSED among them."""
    out: dict[str, dict[int, set[str]]] = {c: defaultdict(set) for c in COLOURS}
    heights = defaultdict(list)
    for text, x, y, w, h in lines:
        middle = y + h / 2
        if middle < HEADER:
            continue
        colour = COLOURS[0 if middle < ROW_ENDS[0] else 1 if middle < ROW_ENDS[1] else 2]
        for key, share in labels_in(text):
            place = round((x + share * w - TEXT_LEFT) / TEXT_STEP)
            if 0 <= place < KINDS:
                out[colour][place].add(key)
                heights[(colour, place)].append(middle)
    for (colour, place), ys in heights.items():
        if abs((min(ys) + max(ys)) / 2 - TEXT_MIDDLE[COLOURS.index(colour)]) > TEXT_OFF:
            out[colour][place].add(MISSED)
    return {c: {k: v for k, v in sorted(kinds.items())} for c, kinds in out.items()}


def badge_of(frame, left: int, top: int, row: int, place: int):
    """The area about a count badge, enlarged, as the brightness of its digit."""
    x, y, step = BADGE
    cx, cy = left + x + TEXT_STEP * place, top + y + step * row
    dx, dy = BADGE_HALF
    grey = frame[cy - dy:cy + dy, cx - dx:cx + dx].min(axis=2)
    big = cv2.resize(grey, None, fx=BADGE_ZOOM, fy=BADGE_ZOOM, interpolation=cv2.INTER_CUBIC)
    return np.clip(big.astype(np.float32) - BADGE_LEVEL, 0, BADGE_SPAN)


_digits: dict[int, np.ndarray] = {}


def digit_scores(badge) -> dict[int, float]:
    """How well each digit fits a badge."""
    side = DIGIT_SIDE
    if not _digits:
        row = cv2.imread(kept_pictures.required(DIGITS), cv2.IMREAD_GRAYSCALE).astype(np.float32)
        _digits.update({n + 1: row[:, n * side:(n + 1) * side] for n in range(9)})
    y, x, around = DIGIT_TOP - DIGIT_SLACK, DIGIT_LEFT - DIGIT_SLACK, side + 2 * DIGIT_SLACK
    area = badge[y:y + around, x:x + around]
    return {d: float(np.nan_to_num(cv2.matchTemplate(area, t, cv2.TM_CCOEFF_NORMED)).max())
            for d, t in _digits.items()}


def counts_of(scores: list[dict[int, float]]) -> tuple[int, ...] | None:
    """How many arcana of each kind of one colour, ten in all, from how well the digits fit their badges. None when
    two ways fit about as well."""
    if len(scores) == 1:
        return (PER_COLOUR,)
    ways = sorted(((sum(s[n] for s, n in zip(scores, way)), way)
                   for way in product(range(1, PER_COLOUR), repeat=len(scores)) if sum(way) == PER_COLOUR),
                  reverse=True)
    return ways[0][1] if ways and ways[0][0] - ways[1][0] >= COUNT_MARGIN else None


def read_page(pictures: list, text_reader, scale: int) -> list[list[str]]:
    """The text of each small grey picture (white on black), all laid out one under the other on one page: alone they
    are too small for the text finder to see."""
    margin, gap = PAGE_MARGIN, PAGE_GAP
    h = max(p.shape[0] for p in pictures) * scale
    page = np.zeros((len(pictures) * (h + gap) + gap, PAGE_WIDTH), np.uint8)
    for n, p in enumerate(pictures):
        big = cv2.resize(p, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
        y = gap + n * (h + gap)
        page[y:y + big.shape[0], margin:margin + big.shape[1]] = big
    out: list[list[str]] = [[] for _ in pictures]
    for line in text_reader.lines(cv2.cvtColor(page, cv2.COLOR_GRAY2BGR)):
        _, y, _, lh = line.box
        n = int((y + lh / 2 - gap / 2) // (h + gap))
        if 0 <= n < len(out):
            out[n].append(line.text)
    return out


def _bright(picture):
    """A small picture of text on black in grey, stretched."""
    return np.clip((picture.max(axis=2).astype(np.int32) - 40) * 255 // 200, 0, 255).astype(np.uint8)


class Loadouts:
    """Reads the loadout screens of one game, frame after frame."""

    def __init__(self, emblems: EmblemKit, arcana: ArcanaKit, panel_kit: observer_panel.PanelKit, text_reader,
                 sides: dict[str, list[str]]):
        self.emblems, self.arcana, self.kit, self.text, self.sides = emblems, arcana, panel_kit, text_reader, sides
        self.emblem_frames = self.arcana_frames = 0
        self.names = defaultdict(Counter)
        self.heads = defaultdict(Counter)
        self.places = defaultdict(Counter)
        self.kinds = defaultdict(Counter)
        self.counts = defaultdict(Counter)
        self.unknown = Counter()

    def add(self, frame) -> None:
        if shows_emblems(frame):
            self.emblem_frames += 1
            for side in SIDES:
                for k, left in enumerate(PANEL_LEFT):
                    for place, emblem in self.emblems.panel(frame, left, PANEL_TOP[side]).items():
                        self.places[(side, k, place)][emblem] += 1
            return
        self.arcana_frames += 1
        hx, hy, hs, sizes = PANEL_HEAD
        for side in SIDES:
            top = PANEL_TOP[side]
            for k, left in enumerate(PANEL_LEFT):
                area = frame[top + hy:top + hy + hs, left + hx:left + hx + hs]
                hero = _clear_head(area, self.kit, self.sides.get(side) or [], sizes)
                if hero:
                    self.heads[(side, k)][hero] += 1
                panel = cv2.resize(frame[top:top + PANEL_HEIGHT, left:left + PANEL_WIDTH], None, fx=PAGE_SCALE,
                                   fy=PAGE_SCALE, interpolation=cv2.INTER_CUBIC)
                lines = [(line.text, *(v / PAGE_SCALE for v in line.box)) for line in self.text.lines(panel)]
                for text, _, y, _, h in lines:
                    if y + h / 2 < HEADER and len(observer_panel.LETTERS.findall(text)) >= 2:
                        self.names[(side, k)][text] += 1
                for row, (colour, kinds) in enumerate(arcana_lines(lines).items()):
                    ids = tuple(self.arcana.by_stats.get((colour, frozenset(stats))) for stats in kinds.values())
                    for stats, known in zip(kinds.values(), ids):
                        if known is None:
                            self.unknown[f"{colour} {'+'.join(sorted(stats))}"] += 1
                    if ids and None not in ids and list(kinds) == list(range(len(kinds))) and len(set(ids)) == len(ids):
                        self.kinds[(side, k, colour)][ids] += 1
                        counts = counts_of([digit_scores(badge_of(frame, left, top, row, place))
                                            for place in range(len(ids))])
                        if counts:
                            self.counts[(side, k, colour)][counts] += 1

    def result(self, people: dict[str, list[dict]]) -> list[dict]:
        """[{side, heroId, playerId, text, emblems: entries or None, arcana: [{id, count}] or None}] for the panels
        whose hero is known: by its head, else by lane as the record has it."""
        out = []
        for side in SIDES:
            heads = [_decided(self.heads[(side, k)]) for k in range(5)]
            heroes = _by_lane(heads, self.sides.get(side) or [])
            for k in range(5):
                if not heroes[k]:
                    continue
                player, text = None, None
                for t, _ in self.names[(side, k)].most_common():
                    found, _ = observer_panel.player_of(t, people.get(side) or [])
                    if found:
                        player, text = found["id"], t
                        break
                least = 2 if self.emblem_frames > 2 else 1
                places = {p: _decided(self.places[(side, k, p)], least) for p in EMBLEM_PLACES}
                emblems = self.emblems.set_of({p: e for p, e in places.items() if e})
                pages = []
                for colour in COLOURS:
                    enough = 2 if self.arcana_frames > 2 else 1
                    ids = _decided(self.kinds[(side, k, colour)], enough)
                    counts = _decided(self.counts[(side, k, colour)], enough)
                    if ids and counts and len(ids) == len(counts):
                        pages += [{"id": i, "count": n, "color": colour} for i, n in zip(ids, counts)]
                if emblems or pages or player:
                    out.append({"side": side, "heroId": heroes[k], "playerId": player, "text": text,
                                "emblems": emblems, "arcana": pages or None})
        return out


def _clear_head(area, kit: observer_panel.PanelKit, heroes: list[str], sizes) -> str | None:
    ranked = observer_panel._ranked(area, kit, "heads", heroes, sizes, HEAD_EDGE)
    if not ranked or ranked[0][0] < HEAD_SCORE or len(ranked) > 1 and ranked[0][0] - ranked[1][0] < HEAD_MARGIN:
        return None
    return ranked[0][3]


def _by_lane(heads: list[str | None], lanes: list[str]) -> list[str | None]:
    """The hero of each of a team's five places, which the broadcast keeps in lane order. heads: the heroes clearly
    seen there; lanes: the team's heroes by lane as the record has them. Places with no clear head take the hero the
    record has for that lane when every head seen stands where the record has it; when some do not, only one place left
    takes the one hero left."""
    out = [h if h and heads.count(h) == 1 else None for h in heads]
    left = [h for h in lanes if h not in out]
    seen = [k for k, h in enumerate(out) if h]
    if len(lanes) == 5 and len(seen) >= 2 and all(lanes[k] == out[k] for k in seen):
        return list(lanes)
    if out.count(None) == 1 and len(left) == 1:
        out[out.index(None)] = left[0]
    return out


# ---------------------------------------------------------------------------------------------------------------- board


@dataclass(frozen=True)
class Board:
    """Where a broadcast's board of play draws each row, both teams mirrored about the middle of the frame.

    rows: the middle of each row, top lane first; head, spell, emblem: the centre of each, by side; the spell and the
    emblem stand spell_rise and emblem_rise pixels above the row's middle; reach, spell_reach, emblem_reach: how far
    about the centre of a head, a spell and an emblem the area looked at goes; names: from and to where a row writes its
    player's name, by side, in the band name_band about the row's middle. A board whose spell_sizes or emblem_sizes is
    empty leaves its spells or emblems unread. With emblem_hue, an emblem is matched only with those of its colour, about
    the middle of the place (emblem_reach halved)."""
    name: str
    title: str
    rows: tuple[int, ...]
    head: dict[str, int]
    spell: dict[str, int]
    emblem: dict[str, int]
    names: dict[str, tuple[int, int]]
    name_band: tuple[int, int]
    head_sizes: tuple[int, ...]
    spell_sizes: tuple[int, ...]
    emblem_sizes: tuple[int, ...]
    spell_rise: int = 0
    emblem_rise: int = 0
    reach: int = 22
    spell_reach: int = 22
    emblem_reach: int = 22
    emblem_hue: bool = False


# Telling emblems by colour as well as by shape: on small icons one shape in two colours matches alike (a green emblem
# was taken for a yellow one). Hues are on OpenCV's circle of 180; the emblems of one colour lie within a few steps of
# each other and those of two colours at least 15 apart.
HUE_SATURATION, HUE_VALUE, HUE_PIXELS, HUE_GAP = 90, 110, 6, 14


def _hue(picture, mask=None) -> float | None:
    """The mean hue of the bright, strongly coloured pixels of a picture (where its mask is opaque); None when there are
    too few of them."""
    hsv = cv2.cvtColor(picture, cv2.COLOR_BGR2HSV)
    keep = (hsv[:, :, 1] > HUE_SATURATION) & (hsv[:, :, 2] > HUE_VALUE)
    if mask is not None:
        keep &= mask >= 128
    if keep.sum() < HUE_PIXELS:
        return None
    angle = hsv[:, :, 0][keep].astype(np.float64) * (np.pi / 90)
    return float(np.degrees(np.arctan2(np.sin(angle).mean(), np.cos(angle).mean())) / 2) % 180


def _same_hue(a: float | None, b: float | None) -> bool:
    if a is None or b is None:
        return False
    gap = abs(a - b) % 180
    return min(gap, 180 - gap) <= HUE_GAP


# The AIC board: spell, main emblem, items, score and gold, name and the hero's head next to the middle.
AIC_BOARD = Board(NAME, "AIC 2026 broadcast", rows=(894, 935, 976, 1017, 1058), head={"BLUE": 898, "RED": 1022},
                  spell={"BLUE": 257, "RED": 1662}, emblem={"BLUE": 295, "RED": 1622},
                  names={"BLUE": (700, 840), "RED": (1082, 1222)}, name_band=(-20, 4), head_sizes=(28, 30, 32, 34),
                  spell_sizes=(28, 30, 32, 34, 36), emblem_sizes=(28, 30, 32, 34, 36))
# The DTDV (national league) boards of the 2026 Winter season. The first rounds: ultimate, spell (grey while it cools
# down), score and gold, name over health with a small main emblem after it, the hero's head, then the items towards
# the middle.
DTDV_BOARD = Board("DTDV26", "Đấu Trường Danh Vọng 2026 broadcast", rows=(890, 933, 975, 1018, 1060),
                   head={"BLUE": 698, "RED": 1222}, spell={"BLUE": 470, "RED": 1451},
                   emblem={"BLUE": 659, "RED": 1260}, names={"BLUE": (540, 645), "RED": (1274, 1385)},
                   name_band=(-22, -2), head_sizes=(26, 28, 30, 32, 34), spell_sizes=(25, 27, 29, 31, 33),
                   emblem_sizes=(18, 20, 22, 24, 26), emblem_rise=5, reach=20, spell_reach=16, emblem_reach=16)
# The later rounds: smaller ultimate and spell over the level, score and gold, name over health with the main emblem
# after it, the items, then the hero's head next to the middle, where the AIC board has its heads too. Its spells are
# too small to tell Punish from Teleport, so they are not read.
DTDV_MIDDLE_BOARD = Board("DTDV26-middle", "Đấu Trường Danh Vọng 2026 broadcast, heads in the middle",
                          rows=(890, 933, 975, 1017, 1060), head={"BLUE": 903, "RED": 1017},
                          spell={"BLUE": 441, "RED": 1479}, emblem={"BLUE": 626, "RED": 1293},
                          names={"BLUE": (505, 614), "RED": (1307, 1410)}, name_band=(-21, -3),
                          head_sizes=(26, 28, 30, 32, 34), spell_sizes=(),
                          emblem_sizes=(16, 18, 20, 22, 24), spell_rise=8, emblem_rise=4, reach=20, spell_reach=12,
                          emblem_reach=12)
# The best-of-five rounds: items, spell then ultimate (larger), score and gold, level over the name with the main emblem
# after it, then the hero's head next to the middle. Only the players are read: on its icons Punish is taken for Heal
# and one green emblem for two others, at every size tried.
DTDV_BIG_BOARD = Board("DTDV26-big", "Đấu Trường Danh Vọng 2026 broadcast, large rows",
                       rows=(838, 891, 944, 997, 1050), head={"BLUE": 887, "RED": 1033},
                       spell={"BLUE": 608, "RED": 1314}, emblem={"BLUE": 836, "RED": 1083},
                       names={"BLUE": (722, 822), "RED": (1100, 1190)}, name_band=(-9, 10),
                       head_sizes=(42, 44, 46, 48, 50), spell_sizes=(), emblem_sizes=(), reach=27)
# The AIC 2026 Wildcard board: a small main emblem over the level, score and gold, name over health, ultimate then
# spell, the items, then the hero's head next to the middle, where the later DTDV rounds have their heads too.
AIC_WILDCARD_BOARD = Board("AIC26-wildcard", "AIC 2026 Wildcard broadcast", rows=(891, 933, 975, 1017, 1059),
                           head={"BLUE": 902, "RED": 1018}, spell={"BLUE": 628, "RED": 1292},
                           emblem={"BLUE": 427, "RED": 1493}, names={"BLUE": (494, 596), "RED": (1324, 1426)},
                           name_band=(-12, 2), head_sizes=(26, 28, 30, 32, 34), spell_sizes=(18, 20, 22, 24),
                           emblem_sizes=(14, 16, 18, 20), spell_rise=5, emblem_rise=7, reach=20, spell_reach=14,
                           emblem_reach=14, emblem_hue=True)
BOARDS = (AIC_BOARD, DTDV_BOARD, DTDV_MIDDLE_BOARD, DTDV_BIG_BOARD, AIC_WILDCARD_BOARD)
# How many frames the names are read on.
NAME_FRAMES = 4
# A board is taken for the one on screen only when this many of its names match the rosters.
BOARD_PLAYERS = 3
# The page the names are laid out on: its width, the margin left of them and the gap between them.
PAGE_WIDTH, PAGE_MARGIN, PAGE_GAP = 640, 100, 30
# The board is there when this many heads of a frame are clear.
BOARD_HEADS = 4


def read_board(frames, sides: dict[str, list[str]], people: dict[str, list[dict]], kit: observer_panel.PanelKit,
               text_reader, with_icons: bool, allowed: set[str] | None = None, board: Board = AIC_BOARD) -> dict | None:
    """What the board of each frame shows of every hero: its player, spell and main emblem, as observer_panel.read
    gives them; None when the board shows on fewer than two frames. frames: (second, frame) of play; sides: the heroes
    of each team by lane; allowed: the spells the game's patch has, None for every one."""
    heads, names = defaultdict(Counter), defaultdict(Counter)
    spells, emblems = defaultdict(Counter), defaultdict(Counter)
    looked = used = 0
    hues = {thing: _hue(*pictures[0]) for thing, pictures in kit.emblems.items()} if board.emblem_hue else {}

    def around(frame, x, y, reach=board.reach):
        return frame[y - reach:y + reach, x - reach:x + reach]

    for _, frame in frames:
        looked += 1
        found = {}
        for side in SIDES:
            for k, y in enumerate(board.rows):
                hero = _clear_head(around(frame, board.head[side], y), kit, sides.get(side) or [], board.head_sizes)
                if hero:
                    found[(side, k)] = hero
        if len(found) < BOARD_HEADS:
            continue
        used += 1
        for key, hero in found.items():
            heads[key][hero] += 1
        rows = [(side, k) for side in SIDES for k in range(5)]
        if used <= NAME_FRAMES:
            pictures = []
            for side, k in rows:
                x0, x1 = board.names[side]
                y = board.rows[k]
                pictures.append(_bright(frame[y + board.name_band[0]:y + board.name_band[1], x0:x1]))
            for scale in (2, 3):
                for row, texts in zip(rows, read_page(pictures, text_reader, scale)):
                    for text in texts:
                        if len(observer_panel.LETTERS.findall(text)) >= 2:
                            names[row][text] += 1
        if with_icons:
            for side, k in rows:
                y = board.rows[k]
                for kind, x, rise, sizes, reach, votes in (
                        ("spells", board.spell[side], board.spell_rise, board.spell_sizes, board.spell_reach, spells),
                        ("emblems", board.emblem[side], board.emblem_rise, board.emblem_sizes, board.emblem_reach,
                         emblems)):
                    if not sizes:
                        continue
                    things = observer_panel.candidates(kit, kind, allowed)
                    if kind == "emblems" and board.emblem_hue:
                        hue = _hue(around(frame, x, y - rise, reach // 2))
                        things = [t for t in things if _same_hue(hues.get(t), hue)]
                    ranked = observer_panel._ranked(around(frame, x, y - rise, reach), kit, kind, things, sizes,
                                                    ICON_EDGE)
                    if ranked and ranked[0][0] >= ICON_SCORE and (
                            len(ranked) == 1 or ranked[0][0] - ranked[1][0] >= ICON_MARGIN):
                        votes[(side, k)][ranked[0][3]] += 1
    if used < 2:
        return None
    notes = [f"board of the {board.title}: read on {used} of {looked} frames"]
    out = {"players": [], "spells": [], "emblems": [], "frames": used, "notes": notes, "board": board.name}
    for side in SIDES:
        heroes = _by_lane([_decided(heads[(side, k)]) for k in range(5)], sides.get(side) or [])
        nobody = []
        for k, hero in enumerate(heroes):
            if not hero:
                nobody.append(f"row {k + 1}: no hero")
                continue
            votes = Counter()
            for text, n in names[(side, k)].items():
                player, _ = observer_panel.player_of(text, people.get(side) or [])
                if player:
                    votes[player["id"]] += n
            player = _decided(votes)
            if player:
                out["players"].append({"side": side, "heroId": hero, "playerId": player, "votes": votes[player],
                                       "text": names[(side, k)].most_common(1)[0][0]})
            else:
                read = [t for t, _ in names[(side, k)].most_common(2)]
                nobody.append(f"{kit.codes.get(hero) or hero} (read {read})")
            for source, target in ((spells, out["spells"]), (emblems, out["emblems"])):
                thing = _decided(source[(side, k)])
                if thing:
                    target.append({"side": side, "heroId": hero, "id": thing, "name": kit.names.get(thing),
                                   "votes": source[(side, k)][thing]})
        mine = Counter(p["playerId"] for p in out["players"] if p["side"] == side)
        twice = {p for p, n in mine.items() if n > 1}
        if twice:
            notes.append(f"{side}: a player read on two rows, both left out")
            out["players"] = [p for p in out["players"] if not (p["side"] == side and p["playerId"] in twice)]
        if nobody:
            notes.append(f"{side}: no player for {', '.join(nobody)}")
    return out


def best_board(reads: list[dict | None], rosters: bool) -> dict | None:
    """The reading of the board that is on screen, among those of every board (None where a board was not seen), None
    when there is none. Boards may draw heads at the same places: with both rosters known, one whose names match fewer
    than BOARD_PLAYERS players is another board."""
    seen = [r for r in reads if r is not None and (not rosters or len(r["players"]) >= BOARD_PLAYERS)]
    return max(seen, key=filled, default=None)


def filled(read: dict) -> tuple[int, int]:
    """How much a reading of a board or of the observer panel gives: its players, then its spells and emblems."""
    return len(read["players"]), len(read["spells"]) + len(read["emblems"])
