"""The game clock and both teams' kills from the top bar of broadcast frames.

Every overlay draws the clock near the top centre and the kills under it, in one of three ways (LOOKS): "7 - 2" in white
in the middle; the game's own bar, a blue and a red number beside "VS"; the same two numbers closer together beside
"KILL". The clock's place is found once per game, then the clock and the numbers are cut out of every frame there, drawn
black on white and read in one go by the recognizer alone: the text detector misses single digits. The look whose
readings make sense most often is the game's.

Frames are 1920 x 1080; BAR is the part of a frame this module needs.
"""

from __future__ import annotations

import os
import re
import sys
from collections.abc import Sequence

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import paths  # noqa: E402,F401  (puts the image reader on the path)

import cv2  # noqa: E402
import numpy as np  # noqa: E402

BAR = (528, 0, 864, 184)  # x, y, width, height on the frame
# Where the overlays seen draw the clock's centre on the frame; another place is looked for over these columns.
PLACES = ((960.5, 114.0), (959.5, 117.5), (944.5, 17.5), (959.5, 102.0))
MIDDLE = (800, 1120)
CLOCK = re.compile(r"(?<!\d)(\d{1,2})[:.](\d{2})(?!\d)")
SCORE = re.compile(r"^\D{0,2}(\d{1,2})\s*[-–—]\s*(\d{1,2})\D{0,2}$")
GROWTH = 3
TIGHT = re.compile(r"^\D*(\d{1,2})\D{0,2}(\d{2})\D*$")  # a cut that holds the clock alone: its colon may be lost
MIN_SURE = 0.55
PAGE = 120  # lines of one page given to the recognizer
# Where the kills are, from the clock's centre: (colour, left, right, top, bottom) of each cut.
LOOKS = {
    "middle": (("WHITE", -58, 58, 22, 48),),
    "versus": (("BLUE", -74, -18, 5, 43), ("RED", 15, 70, 5, 43)),
    "kill": (("BLUE", -56, -10, 24, 56), ("RED", 10, 56, 24, 56)),
}


def level(cut: np.ndarray, colour: str) -> np.ndarray:
    """How much of this colour each pixel has, 0 to 255; LIGHT is any colour."""
    b, g, r = (cut[..., i].astype(np.int16) for i in range(3))
    if colour == "WHITE":
        level = np.minimum(np.minimum(b, g), r)
    elif colour == "LIGHT":
        level = np.maximum(np.maximum(b, g), r)
    elif colour == "BLUE":
        level = b - r
    else:
        level = r - np.maximum(g, b)
    return np.clip(level, 0, 255).astype(np.float32)


def ink(cut: np.ndarray, colour: str) -> np.ndarray:
    """The numbers of this colour black on white."""
    shown = level(cut, colour)
    low, high = np.percentile(shown, 60), np.percentile(shown, 99.5)
    return (255 - np.clip((shown - low) / max(high - low, 24.0) * 255, 0, 255)).astype(np.uint8)


def digits() -> dict[tuple[str, int], np.ndarray]:
    """The digits of the game's own bar, from score_digits.txt: blue and red for kills, light for the counters."""
    out: dict[tuple[str, int], list] = {}
    rows: list = []
    with open(os.path.join(HERE, "score_digits.txt"), encoding="ascii") as handle:
        for line in handle:
            words = line.split()
            if len(words) == 2:
                rows = out[(words[0], int(words[1]))] = []
            elif len(words) == 1:
                rows.append([int(c, 16) for c in words[0]])
    return {key: np.array(drawn, np.float32) for key, drawn in out.items()}


DIGITS = digits()
SIZES = (1.0, 0.89)  # of the game's own bar: 2025's broadcasts drew it larger than 2026's
ALIKE = 0.6  # how well a digit must fit to be one
BESIDE = 0.75  # and a second one, as a share of the first's fit: the ground beside a digit fits some digit a little
STEP = (10, 19)  # pixels between the middles of two digits of one number, at the larger size
CLOSE = 0.12  # digits that fit this much worse than the best may still be the right one
DOUBT = 4.0  # cost of a digit for each 1.0 it fits worse than the best
LESS_LIKELY = 0.35  # cost of one digit where two fit, and of two where the second fits badly
OTHER_READER = 0.3  # cost of a number only the recognizer saw
SLASHED = 0.3  # cost of a 0 where the recognizer read 6 or 8: one overlay strikes its zeros through


def with_slashed(text: str, sure: float) -> dict[int, float]:
    """The number read, and the one it is if its 6 or 8 is a zero struck through."""
    doubt = round(0.3 * (1 - sure), 3)
    other = re.sub("[68]$", "0", text)
    return {int(text): doubt} if other == text else {int(text): doubt, int(other): doubt + SLASHED}


def number(cut: np.ndarray, colour: str, size: float = 1.0) -> dict[int, float]:
    """What the cut of the game's own bar may show: numbers and what believing each costs, 0 for the best."""
    shown = cv2.copyMakeBorder(level(cut, colour), 6, 6, 10, 10, cv2.BORDER_REPLICATE)
    found = []  # (fit, digit, middle, top)
    for (team, digit), drawn in DIGITS.items():
        if team != colour:
            continue
        if size != 1.0:
            drawn = cv2.resize(drawn, None, fx=size, fy=size, interpolation=cv2.INTER_AREA)
        fit = cv2.matchTemplate(shown, drawn, cv2.TM_CCOEFF_NORMED)
        for _ in range(3):
            _, best, _, (x, y) = cv2.minMaxLoc(fit)
            if best < ALIKE:
                break
            found.append((best, digit, x + drawn.shape[1] / 2, y))
            fit[:, max(0, x - 6):x + 7] = -1
    if not found:
        return {}
    top = max(found)
    here = [f for f in found if abs(f[2] - top[2]) < 5 and top[0] - f[0] <= CLOSE]
    beside = [f for f in found
              if STEP[0] * size <= abs(f[2] - top[2]) <= STEP[1] * size and abs(f[3] - top[3]) <= 2]
    two = bool(beside) and max(beside)[0] >= BESIDE * top[0]
    out: dict[int, float] = {}
    for f in here:
        doubt = DOUBT * (top[0] - f[0])
        out[f[1]] = min(out.get(f[1], 9.0), doubt + LESS_LIKELY * two)
        for other in beside:
            left, right = sorted((f, other), key=lambda d: d[2])
            if left[1] and max(beside)[0] - other[0] <= CLOSE:  # no number starts with 0
                value = left[1] * 10 + right[1]
                worse = doubt + DOUBT * (max(beside)[0] - other[0]) + LESS_LIKELY * (not two)
                out[value] = min(out.get(value, 9.0), worse)
    least = min(out.values())
    return {value: round(doubt - least, 3) for value, doubt in out.items()}


def weigh(read: dict[int, float], seen: dict[int, float]) -> None:
    """Puts what the digits laid over a cut may show into what the recognizer read there."""
    both = {value: cost / 2 if value in read else cost for value, cost in seen.items()}
    both.update({value: OTHER_READER for value in read if value not in seen})
    read.clear()
    read.update(both)


def best_fit(cut: np.ndarray, colour: str, size: float) -> float:
    shown = cv2.copyMakeBorder(level(cut, colour), 6, 6, 10, 10, cv2.BORDER_REPLICATE)
    return max(float(cv2.matchTemplate(shown, cv2.resize(drawn, None, fx=size, fy=size, interpolation=cv2.INTER_AREA),
                                       cv2.TM_CCOEFF_NORMED).max())
               for (team, _), drawn in DIGITS.items() if team == colour)


def size_of(cuts: list[tuple[np.ndarray, str]], sizes: Sequence[float]) -> float:
    """The size the digits of these cuts, each with its colour, are drawn in."""
    return max(sizes, key=lambda size: sum(best_fit(c, colour, size) for c, colour in cuts[::max(1, len(cuts) // 8)]))


def grown(image: np.ndarray) -> np.ndarray:
    return cv2.resize(image, None, fx=GROWTH, fy=GROWTH, interpolation=cv2.INTER_CUBIC)


def cut(bar: np.ndarray, x0: float, x1: float, y0: float, y1: float) -> np.ndarray:
    """The pixels of the bar in this box of the frame, black where the bar ends."""
    x0, x1, y0, y1 = (round(v) for v in (x0 - BAR[0], x1 - BAR[0], y0 - BAR[1], y1 - BAR[1]))
    out = np.zeros((y1 - y0, x1 - x0, 3), np.uint8)
    h, w = bar.shape[:2]
    top, left, bottom, right = max(y0, 0), max(x0, 0), min(y1, h), min(x1, w)
    if bottom > top and right > left:
        out[top - y0:bottom - y0, left - x0:right - x0] = bar[top:bottom, left:right]
    return out


def seconds(text: str, pattern: re.Pattern = CLOCK) -> int | None:
    hit = pattern.search(text.replace(" ", ""))
    if not hit or int(hit.group(2)) >= 60:
        return None
    return int(hit.group(1)) * 60 + int(hit.group(2))


class KillScores:
    def __init__(self, threads: int = 2):
        from reader.text import TextReader

        self.reader = TextReader(threads=threads)

    def clock_at(self, bars: list[np.ndarray], place: tuple[float, float]) -> list[tuple[int | None, float]]:
        x, y = place
        cuts = [cv2.cvtColor(grown(cut(b, x - 42, x + 42, y - 15, y + 15)), cv2.COLOR_BGR2GRAY) for b in bars]
        return [(seconds(text, TIGHT), sure) for text, sure in self.lines(cuts)]

    def clock_place(self, bars: list[np.ndarray], tries: int = 9) -> tuple[float, float] | None:
        """The centre of the game clock on the frame: a place other overlays have it, or where a few frames show it."""
        step = max(1, len(bars) // tries)
        probe = bars[step // 2::step]
        known = [(sum(sure for clock, sure in self.clock_at(probe, place) if clock is not None), place)
                 for place in PLACES]
        if max(known)[0] >= 0.5 * len(probe):
            return max(known)[1]
        found = []
        for bar in probe:
            part = bar[:, MIDDLE[0] - BAR[0]:MIDDLE[1] - BAR[0]]
            for line in self.reader.lines(grown(part)):
                hit = CLOCK.search(line.text)
                if hit and seconds(line.text) is not None:
                    x, y, w, h = line.box
                    # A mark beside the clock may stand in its line: the clock's share of the letters is its place.
                    found.append((x + w * sum(hit.span()) / 2 / len(line.text), y + h / 2))
        if len(found) < 2:
            return None
        x, y = np.median(np.array(found), axis=0)
        return MIDDLE[0] + float(x) / GROWTH, BAR[1] + float(y) / GROWTH

    def lines(self, cuts: list[np.ndarray]) -> list[tuple[str, float]]:
        """The text of each black on white cut, read as one line."""
        engine = self.reader._engine()
        out = []
        for start in range(0, len(cuts), PAGE):
            part = cuts[start:start + PAGE]
            width = max(c.shape[1] for c in part) + 24
            page = np.full((sum(c.shape[0] + 16 for c in part), width), 255, np.uint8)
            boxes, y = [], 8
            for c in part:
                page[y:y + c.shape[0], 12:12 + c.shape[1]] = c
                boxes.append((12, y, 12 + c.shape[1], y + c.shape[0]))
                y += c.shape[0] + 16
            out += [(text, float(sure)) for text, sure, *_ in engine.recognize(page, np.array(boxes, np.float32))]
        return out

    def scores(self, drawn: list[tuple[list[np.ndarray], Sequence[str]]]) -> list[tuple[re.Match | None, float]]:
        """The two numbers of each picture, given as one cut that holds both or as one of each with a dash put between
        them, and the colours they are in. None where no two numbers were read for sure."""
        pages = []
        for cuts, colours in drawn:
            inks = [grown(ink(c, colour)) for c, colour in zip(cuts, colours)]
            if len(inks) == 2:
                height = inks[0].shape[0]
                dash = np.full((height, 16 * GROWTH), 255, np.uint8)
                dash[height // 2 - 3:height // 2 + 4, 3 * GROWTH:13 * GROWTH] = 0
                inks = [inks[0], dash, inks[1]]
            pages.append(np.hstack(inks))
        return [(SCORE.match(text.strip()) if sure >= MIN_SURE else None, sure) for text, sure in self.lines(pages)]

    def pairs(self, drawn: list[tuple[list[np.ndarray], Sequence[str]]]) -> list[tuple[dict, dict]]:
        """The same as the numbers each of the two may be and what believing each costs, {} where nothing was read."""
        return [(with_slashed(hit.group(1), sure), with_slashed(hit.group(2), sure)) if hit else ({}, {})
                for hit, sure in self.scores(drawn)]

    def read(self, bars: list[np.ndarray], place: tuple[float, float] | None) -> tuple[str | None, list[dict]]:
        """(the look, {clock, blue, red} of every frame): the clock in seconds or None, each team's kills as the numbers
        they may be and what believing each costs ({} where nothing was read). `place` is the clock's (clock_place)."""
        rows: list[dict] = [{"clock": None, "blue": {}, "red": {}} for _ in bars]
        if place is None:
            return None, rows
        cx, cy = place
        for row, (clock, _) in zip(rows, self.clock_at(bars, place)):
            row["clock"] = clock
        looks = {}
        for name, parts in LOOKS.items():
            looks[name] = self.scores([([cut(bar, cx + x0, cx + x1, cy + y0, cy + y1) for _, x0, x1, y0, y1 in parts],
                                        [colour for colour, *_ in parts]) for bar in bars])
        name = max(looks, key=lambda n: sum(sure for hit, sure in looks[n] if hit))
        for row, (hit, sure) in zip(rows, looks[name]):
            if hit:
                row["blue"], row["red"] = (with_slashed(hit.group(side), sure) for side in (1, 2))
        if name == "versus":
            self.add_digits(bars, rows, cx, cy)
        return name, rows

    def add_digits(self, bars: list[np.ndarray], rows: list[dict], cx: float, cy: float) -> None:
        """The game's own bar has one typeface: its digits are laid over the cuts, and both readings weighed."""
        for side, (colour, x0, x1, y0, y1) in zip(("blue", "red"), LOOKS["versus"]):
            cuts = [cut(bar, cx + x0, cx + x1, cy + y0, cy + y1) for bar in bars]
            size = size_of([(c, colour) for c in cuts], SIZES)
            for row, c in zip(rows, cuts):
                weigh(row[side], number(c, colour, size))
