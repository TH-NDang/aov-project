"""The arcana band of the Vietnamese broadcast of Đấu Trường Danh Vọng, from the second half of Winter 2026.

Some twenty seconds after a game starts, a band across the bottom of the screen shows one team's five players with
their arcana, then the other team's, each for five to ten seconds. Right of the team's logo stands a column for each
player, in lane order: the hero's head, the lane and the name, then a row for each colour (red, purple, green). A row
shows one kind of arcana, or two side by side: an icon with the count on a badge (x10, x7) and the names of the kind's
stats beside it, one under the other.

The kind is the one of its colour whose stats the text names; the counts of a row of two add up to ten.
"""

from __future__ import annotations

import os
import re
import unicodedata
from collections import Counter, defaultdict
from difflib import SequenceMatcher
from itertools import product

import cv2
import numpy as np

import aic
import kept_pictures
import observer_panel

NAME = "arcana-band"
HERE = os.path.dirname(os.path.abspath(__file__))
# The band on a 1920 x 1080 frame: its rows, and the left edge of its part right of the team's logo.
TOP, BOTTOM, LEFT = 830, 1075, 255
# A picture of that part shrunk SHRINK times, whose alpha marks the pixels every band draws alike: a frame whose pixels
# there differ from it by less than LIKE on average shows the band.
BACKGROUND = os.path.join(HERE, "arcana_band.png")
SHRINK, LIKE = 4, 15
# Left edge of the first player's column, and how far the next one is.
COLUMN_LEFT, COLUMN_STEP = 262, 332
# From a column's left edge and the band's top: the area holding the hero's head and the sizes it is drawn at, and the
# area of the player's name.
HEAD = (0, 18, 52, (36, 38, 40, 42, 44))
NAME_AREA = (50, 42, 172, 74)
# The colour of each row, the height of its middle, and how far above and below it its text reaches.
COLOURS = ("RED", "PURPLE", "GREEN")
ROW_MIDDLE = (97, 151, 201)
ROW_HALF = 27
# Left and right edges of the text of the first and of the second kind of a row.
KIND_TEXT = ((50, 166), (212, 330))
# The lines of a kind stand about its row's middle: lines whose middle is off by more than this leave one unread.
MIDDLE_OFF = 5
# Lines whose middles are closer than this are pieces of one line.
SAME_LINE = 7
# Pictures are enlarged this much and laid out this many to a row of a page the text reader reads at once, this far
# apart: alone they are too small for its text finder.
TEXT_SCALE, PAGE_COLUMNS, PAGE_GAP = 2, 4, 40
# Likeness of the text read to the names of a kind's stats needed to take it, and how much better than the next kind.
KIND_SCORE, KIND_MARGIN = 0.72, 0.08
PER_COLOUR = 10
# Shorter names the band writes for the stats of the Wiki's names.
SHORT = {"Tỷ lệ chí mạng": ("Tỉ lệ chí mạng",), "Sát thương chí mạng": ("ST chí mạng",), "Máu tối đa": ("Máu",)}
# Centre of the count badge of each kind, from the column's left edge and its row's middle, and half its side. The
# badge writes the count white on blue after a small x; the text reader misses such small figures, so the digit is
# compared, enlarged BADGE_ZOOM times, with the digits 1 to 9 kept side by side in DIGITS, each DIGIT_SIDE wide.
BADGE = ((44, 15), (204, 15))
BADGE_HALF = 11
BADGE_ZOOM, BADGE_LEVEL, BADGE_SPAN = 4, 60, 160
DIGITS = os.path.join(HERE, "arcana_band_digits.png")
DIGIT_SIDE = 36
# The digit stands in the right part of the enlarged badge.
DIGIT_FROM = 34
# Counts are taken when their digits fit clearly better together than any other counts adding up to ten.
COUNT_MARGIN = 0.04


def folded(text: str) -> str:
    """Letters alone, lower case, without accents: the reader often misses or mistakes them."""
    plain = unicodedata.normalize("NFD", text.replace("đ", "d").replace("Đ", "D"))
    return re.sub(r"[^a-z]", "", "".join(c for c in plain if not unicodedata.combining(c)).lower())


class Kinds:
    """The tier 3 arcana of each colour, with the ways the band may name their stats."""

    def __init__(self, arcana: list[dict]):
        self.by_colour: dict[str, list[tuple[str, int, list[str]]]] = defaultdict(list)
        for t in arcana:
            if t.get("tier") != 3 or t.get("color") not in COLOURS:
                continue
            stats = re.sub(r"^.*?\bIII\s+", "", t["name"]).split("/")
            ways = ["".join(folded(s) for s in names)
                    for names in product(*[(s, *SHORT.get(s.strip(), ())) for s in stats])]
            self.by_colour[t["color"]].append((t["id"], len(stats), ways))

    def kind(self, colour: str, text: str) -> tuple[str, int] | None:
        """The arcana of the colour whose stats the text names, with how many lines they take; None when unsure."""
        got = folded(text)
        if not got:
            return None
        scored = sorted(((max(SequenceMatcher(None, got, w, autojunk=False).ratio() for w in ways), i, n)
                         for i, n, ways in self.by_colour.get(colour) or []), reverse=True)
        if not scored or scored[0][0] < KIND_SCORE or len(scored) > 1 and scored[0][0] - scored[1][0] < KIND_MARGIN:
            return None
        return scored[0][1], scored[0][2]


_background: tuple[np.ndarray, np.ndarray] | None = None


def _picture() -> tuple[np.ndarray, np.ndarray]:
    global _background
    if _background is None:
        picture = cv2.imread(kept_pictures.required(BACKGROUND), cv2.IMREAD_UNCHANGED)
        _background = picture[:, :, :3].astype(np.float32), picture[:, :, 3] > 127
    return _background


def shows_band(frame) -> bool:
    """Whether a 1920 x 1080 frame shows the band."""
    background, static = _picture()
    part = frame[TOP:BOTTOM, LEFT:]
    small = cv2.resize(part, (background.shape[1], background.shape[0]), interpolation=cv2.INTER_AREA)
    return float(np.abs(small.astype(np.float32) - background).mean(axis=2)[static].mean()) < LIKE


def kind_lines(lines: list[tuple[str, float]], middle: float) -> tuple[str, int, bool]:
    """The text of one kind from its lines (text, middle height) read in its area, with how many lines it took and
    whether they stand about the row's middle as a whole text does. The reader may give a line twice, or in pieces
    beside the whole: the one with the most letters stands for it. Specks of one letter are no line."""
    rows: list[list[tuple[str, float]]] = []
    for text, y in sorted(lines, key=lambda line: line[1]):
        if len(folded(text)) < 2:
            continue
        if rows and y - rows[-1][-1][1] < SAME_LINE:
            rows[-1].append((text, y))
        else:
            rows.append([(text, y)])
    if not rows:
        return "", 0, False
    text = " ".join(max(row, key=lambda line: len(folded(line[0])))[0] for row in rows)
    heights = [sum(y for _, y in row) / len(row) for row in rows]
    return text, len(rows), abs((heights[0] + heights[-1]) / 2 - middle) <= MIDDLE_OFF


def badge_of(frame, column: int, row: int, kind: int) -> np.ndarray:
    """The count badge of a kind, enlarged, as the brightness of its white text."""
    bx, by = BADGE[kind]
    cx, cy = COLUMN_LEFT + COLUMN_STEP * column + bx, TOP + ROW_MIDDLE[row] + by
    area = frame[cy - BADGE_HALF:cy + BADGE_HALF, cx - BADGE_HALF:cx + BADGE_HALF].min(axis=2)
    big = cv2.resize(area, None, fx=BADGE_ZOOM, fy=BADGE_ZOOM, interpolation=cv2.INTER_CUBIC)
    return np.clip(big.astype(np.float32) - BADGE_LEVEL, 0, BADGE_SPAN)


_digits: dict[int, np.ndarray] = {}


def digit_scores(badge) -> dict[int, float]:
    """How well each digit fits a badge."""
    if not _digits:
        row = cv2.imread(kept_pictures.required(DIGITS), cv2.IMREAD_GRAYSCALE).astype(np.float32)
        _digits.update({n + 1: row[:, n * DIGIT_SIDE:(n + 1) * DIGIT_SIDE] for n in range(row.shape[1] // DIGIT_SIDE)})
    area = badge[:, DIGIT_FROM:]
    return {d: float(np.nan_to_num(cv2.matchTemplate(area, t, cv2.TM_CCOEFF_NORMED)).max())
            for d, t in _digits.items() if t.shape[0] <= area.shape[0] and t.shape[1] <= area.shape[1]}


def counts_of(scores: list[dict[int, float]]) -> tuple[int, ...] | None:
    """The counts of a row's kinds, ten in all, from how well the digits fit their badges: ten for one kind; for two,
    the pair that fits clearly best. None when two pairs fit about as well."""
    if len(scores) == 1:
        return (PER_COLOUR,)
    a, b = scores
    ways = sorted(((a.get(n, -1.0) + b.get(PER_COLOUR - n, -1.0), (n, PER_COLOUR - n)) for n in range(1, PER_COLOUR)),
                  reverse=True)
    return ways[0][1] if ways[0][0] - ways[1][0] >= COUNT_MARGIN else None


class Band:
    """Reads the arcana bands of one game, frame after frame."""

    def __init__(self, kinds: Kinds, panel_kit: observer_panel.PanelKit, text_reader, sides: dict[str, list[str]],
                 people: dict[str, list[dict]]):
        self.kinds, self.kit, self.text, self.sides, self.people = kinds, panel_kit, text_reader, sides, people
        self.frames = Counter()
        self.unsure = Counter()
        self.names = defaultdict(Counter)
        self.heads = defaultdict(Counter)
        self.rows = defaultdict(Counter)

    def side_of(self, names: list[str]) -> str | None:
        """The side whose players the five names name: three of them at least, and more than of the other side."""
        found = Counter()
        for side, people in self.people.items():
            for text in names:
                player, _ = observer_panel.player_of(text, people)
                if player:
                    found[side] += 1
        ranked = found.most_common()
        if not ranked or ranked[0][1] < 3 or len(ranked) > 1 and ranked[1][1] >= ranked[0][1]:
            return None
        return ranked[0][0]

    def add(self, frame) -> str | None:
        """Reads a frame that shows the band; returns the side it shows, None when its names name no team."""
        pictures, places = [], []
        for c in range(5):
            left = COLUMN_LEFT + COLUMN_STEP * c
            x0, y0, x1, y1 = NAME_AREA
            pictures.append(aic._bright(frame[TOP + y0:TOP + y1, left + x0:left + x1]))
            places.append((c, "name", 0))
            for row, middle in enumerate(ROW_MIDDLE):
                for k, (x0, x1) in enumerate(KIND_TEXT):
                    area = frame[TOP + middle - ROW_HALF:TOP + middle + ROW_HALF, left + x0:min(left + x1, 1920)]
                    pictures.append(aic._bright(area))
                    places.append((c, row, k))
        texts = dict(zip(places, self._lines(pictures)))
        names = [" ".join(t for t, _ in texts[(c, "name", 0)]) for c in range(5)]
        side = self.side_of(names)
        if side is None:
            self.unsure["side"] += 1
            return None
        self.frames[side] += 1
        for c in range(5):
            left = COLUMN_LEFT + COLUMN_STEP * c
            self.names[(side, c)][names[c]] += 1
            hx, hy, hs, sizes = HEAD
            hero = aic._clear_head(frame[TOP + hy:TOP + hy + hs, left + hx:left + hx + hs], self.kit,
                                   self.sides.get(side) or [], sizes)
            if hero:
                self.heads[(side, c)][hero] += 1
            for row in range(len(ROW_MIDDLE)):
                ids = self._kinds_of(texts, c, row)
                if not ids:
                    self.unsure["kind"] += 1
                    continue
                counts = counts_of([digit_scores(badge_of(frame, c, row, k)) for k in range(len(ids))])
                if counts is None:
                    self.unsure["count"] += 1
                    continue
                self.rows[(side, c, row)][tuple(zip(ids, counts))] += 1
        return side

    def _kinds_of(self, texts: dict, column: int, row: int) -> list[str] | None:
        """The kinds of arcana of a row, one or two, from the lines read in their areas; None when one is unsure."""
        ids = []
        for k in range(len(KIND_TEXT)):
            # Heights are from the top of the kind's area, where the row's middle stands at ROW_HALF.
            text, n, centred = kind_lines(texts[(column, row, k)], ROW_HALF)
            if not text:
                break
            found = self.kinds.kind(COLOURS[row], text)
            if found is None or found[1] != n or not centred:
                return None
            ids.append(found[0])
        return ids if ids and len(set(ids)) == len(ids) else None

    def _lines(self, pictures: list) -> list[list[tuple[str, float]]]:
        """The lines read on each picture: (text, middle height in the picture's own pixels). The pictures are laid
        out on one page, PAGE_COLUMNS to a row."""
        out: list[list[tuple[str, float]]] = [[] for _ in pictures]
        h = max(p.shape[0] for p in pictures) * TEXT_SCALE + PAGE_GAP
        w = max(p.shape[1] for p in pictures) * TEXT_SCALE + PAGE_GAP
        rows = (len(pictures) + PAGE_COLUMNS - 1) // PAGE_COLUMNS
        page = np.zeros((rows * h + PAGE_GAP, PAGE_COLUMNS * w + PAGE_GAP), np.uint8)
        for n, p in enumerate(pictures):
            big = cv2.resize(p, None, fx=TEXT_SCALE, fy=TEXT_SCALE, interpolation=cv2.INTER_CUBIC)
            y, x = PAGE_GAP + (n // PAGE_COLUMNS) * h, PAGE_GAP + (n % PAGE_COLUMNS) * w
            page[y:y + big.shape[0], x:x + big.shape[1]] = big
        for line in self.text.lines(cv2.cvtColor(page, cv2.COLOR_GRAY2BGR)):
            lx, ly, lw, lh = line.box
            mx, my = lx + lw / 2 - PAGE_GAP / 2, ly + lh / 2 - PAGE_GAP / 2
            n = int(my // h) * PAGE_COLUMNS + int(mx // w)
            if 0 <= mx < PAGE_COLUMNS * w and 0 <= n < len(out):
                out[n].append((line.text, (ly + lh / 2 - PAGE_GAP - (n // PAGE_COLUMNS) * h) / TEXT_SCALE))
        return out

    def result(self) -> list[dict]:
        """[{side, heroId, playerId, text, emblems: None, arcana: [{id, count, color}]}] for the columns whose hero is
        known: by its head, else by lane as the record has it. A colour whose reading is unsure is left out."""
        out = []
        for side in self.frames:
            heads = [aic._decided(self.heads[(side, c)], 1) for c in range(5)]
            heroes = aic._by_lane(heads, self.sides.get(side) or [])
            enough = 2 if self.frames[side] > 2 else 1
            for c in range(5):
                if not heroes[c]:
                    continue
                player, text = None, None
                for t, _ in self.names[(side, c)].most_common():
                    found, _ = observer_panel.player_of(t, self.people.get(side) or [])
                    if found:
                        player, text = found["id"], t
                        break
                pages = []
                for row, colour in enumerate(COLOURS):
                    kinds = aic._decided(self.rows[(side, c, row)], enough)
                    if kinds:
                        pages += [{"id": i, "count": n, "color": colour} for i, n in kinds]
                if pages:
                    out.append({"side": side, "heroId": heroes[c], "playerId": player, "text": text,
                                "emblems": None, "arcana": pages})
        return out
