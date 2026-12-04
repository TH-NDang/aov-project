"""The game's five lane marks, found in a picture and told to the player names beside them.

Broadcasts put the mark of a player's lane on the player's card: a white mark on a plate in the team's colour, near the
name. The marks are drawn here from the same outlines the apps draw them with (packages/ui hero-marks.tsx, on a 48
grid), and looked for by their light and dark alone, so the colour of the plate does not matter. A player name is told
the lane of the mark that goes with it: names and marks are paired one to one so that all pairs together lie closest,
which keeps each name with the mark of its own card when two rows of cards stand one above the other.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

import cv2
import numpy as np

LANES = ("TOP", "JUNGLE", "MID", "DRAGON", "SUPPORT")
GRID = 48
# Side, in pixels, the picture is scaled to so that a mark of the size looked for is this wide.
SIDE = 16
SCALE_STEP = 1.15
# Marks looked for: from 12 px, or 0.9% of the long side, up to 5% of the long side.
MIN_SIDE = 12
MIN_SIDE_SHARE = 0.009
MAX_SIDE_SHARE = 0.05
ACCEPT = 0.62
# Windows whose light varies less than this (on 0 to 1) are plain and hold no mark.
MIN_CONTRAST = 0.12
# A mark must look more like its lane than like any other lane by this much.
MARGIN = 0.08
# A name and a mark are paired only when the mark lies within this many of its own sides of the name.
REACH = 8.0
# A broadcast draws all its lane marks at one size, and they read about equally well. A mark smaller or larger than the
# strongest by more than this factor, or weaker by more than this score, is something else that looks a little like a
# mark (a jersey stripe, a corner of a logo): it must not take a name only because it lies closer to it.
SET_SIZE = 1.3
SET_SCORE = 0.2
# Within the set, a weaker mark counts as lying farther away: this many of its sides per point of score (on 0 to 1)
# below the strongest. Nearness alone then decides only between marks that read about equally well.
WEAKER = 5.0

_TOP = {
    "fill": [[(2, 2), (43.9, 2), (33.9, 12), (12, 12), (12, 33.9), (2, 43.9)]],
    "stroke": [[(44.8, 7), (44.8, 44.8), (7, 44.8), (14.6, 37.2), (37.2, 37.2), (37.2, 14.6)]],
    "disks": [(22.5, 25.5, 6)],
    # The second dot, half hidden behind the first: a disk with the first dot's surround cut out of it.
    "crescent": ((28.5, 19.5, 4.5), (22.5, 25.5, 8)),
}
_JUNGLE = {
    "fill": [[(7.6, 7.6), (33.2, 7.6), (7.6, 33.2)], [(40.4, 40.4), (14.8, 40.4), (40.4, 14.8)]],
    "stroke": [[(3.2, 3.2), (44.8, 3.2), (44.8, 44.8), (3.2, 44.8)]],
}
_MID = {
    "fill": [[(40, 2), (46, 2), (46, 8), (8, 46), (2, 46), (2, 40)]],
    "stroke": [[(3.2, 3.2), (33.1, 3.2), (25.5, 10.8), (10.8, 10.8), (10.8, 25.5), (3.2, 33.1)],
               [(44.8, 44.8), (14.9, 44.8), (22.5, 37.2), (37.2, 37.2), (37.2, 22.5), (44.8, 14.9)]],
}
_DRAGON = {
    "fill": [[(46, 46), (4.1, 46), (14.1, 36), (36, 36), (36, 14.1), (46, 4.1)]],
    "stroke": [[(3.2, 41), (3.2, 3.2), (41, 3.2), (33.4, 10.8), (10.8, 10.8), (10.8, 33.4)]],
    "disks": [(24, 24, 6)],
}
# The roaming support mark: wings around a diamond, the diamond cut out of the wings (even-odd).
_SUPPORT_PATH = (
    "M3.43 3.58L3.73 3.70L6.62 6.76L15.54 16.34L16.46 17.52L16.74 24.00L17.78 27.77L18.88 30.08L23.24 37.01L23.88 38.54"
    "L25.15 37.37L25.66 36.15L29.96 29.32L30.95 26.92L31.93 22.42L32.06 17.68L32.39 16.96L43.96 4.55L44.95 3.70"
    "L45.39 3.48L45.69 3.94L45.66 6.01L45.43 8.20L44.62 11.85L43.64 13.67L42.67 15.01L39.68 17.88L37.27 19.50"
    "L36.48 20.60L36.35 21.45L36.64 21.78L37.49 21.71L39.05 20.84L41.99 18.90L45.27 16.34L45.63 16.71L45.54 18.04"
    "L44.70 21.08L44.15 21.93L43.69 22.84L42.84 23.82L40.65 25.62L38.46 26.64L36.15 27.25L35.45 27.65L35.01 28.25"
    "L35.18 28.68L35.55 28.96L37.61 28.77L38.95 28.54L42.48 27.39L42.72 28.38L41.68 30.32L40.67 31.41L39.02 32.51"
    "L36.64 33.40L32.63 33.74L31.66 34.04L27.52 38.70L25.60 41.50L25.05 42.72L23.88 43.81L23.26 42.23L21.19 39.07"
    "L19.32 36.76L16.54 33.97L16.10 33.74L12.21 33.50L9.39 32.51L7.96 31.52L7.10 30.67L6.15 29.35L5.85 28.25"
    "L6.01 27.87L6.38 27.63L9.66 28.59L12.21 28.91L13.18 28.93L13.57 28.25L13.30 27.89L12.21 27.22L9.90 26.63"
    "L7.95 25.70L6.38 24.65L5.28 23.59L4.29 22.18L3.34 20.04L2.96 17.56L3.13 16.71L3.58 16.45L6.25 18.81L9.29 20.83"
    "L10.39 21.29L11.24 21.89L11.85 21.45L11.82 20.48L11.48 19.89L7.44 16.71L5.28 14.37L4.25 12.82L3.46 10.63Z"
    "M23.88 13.55L24.19 13.67L25.15 14.64L25.58 15.86L26.08 16.59L26.58 17.92L28.09 20.72L28.69 22.42L28.13 24.12"
    "L26.57 27.04L26.13 28.25L25.58 29.08L25.13 30.32L24.36 31.09L24.00 31.41L23.71 31.17L23.27 29.96L22.71 29.10"
    "L22.30 27.96L21.76 27.16L19.64 22.54L19.87 21.75Z"
)
_STROKE = 2.4
# Broadcasts draw the outlines of the other pieces of the map faint, and some not at all.
_OUTLINE = 110
_OVERSAMPLE = 8


def _subpaths(path: str) -> list[list[tuple[float, float]]]:
    """The closed outlines of a path written with M, L and Z only."""
    return [[(float(x), float(y)) for x, y in re.findall(r"([\d.]+)\s+([\d.]+)", part)]
            for part in path.split("M") if part.strip()]


def draw(lane: str, side: int) -> np.ndarray:
    """The mark of a lane as light (1) on dark (0), `side` pixels a side, its edges smoothed."""
    big = side * _OVERSAMPLE
    k = big / GRID
    canvas = np.zeros((big, big), np.uint8)

    def points(outline):
        return np.round(np.array(outline) * k).astype(np.int32)

    if lane == "SUPPORT":
        for outline in _subpaths(_SUPPORT_PATH):
            layer = np.zeros_like(canvas)
            cv2.fillPoly(layer, [points(outline)], 255, cv2.LINE_8)
            canvas ^= layer
    else:
        shape = {"TOP": _TOP, "JUNGLE": _JUNGLE, "MID": _MID, "DRAGON": _DRAGON}[lane]
        for outline in shape.get("stroke", []):
            cv2.polylines(canvas, [points(outline)], True, _OUTLINE, max(1, round(_STROKE * k)), cv2.LINE_8)
        for outline in shape.get("fill", []):
            cv2.fillPoly(canvas, [points(outline)], 255, cv2.LINE_8)
        for x, y, r in shape.get("disks", []):
            cv2.circle(canvas, (round(x * k), round(y * k)), round(r * k), 255, -1, cv2.LINE_8)
        if "crescent" in shape:
            (x, y, r), (cx, cy, cr) = shape["crescent"]
            layer = np.zeros_like(canvas)
            cv2.circle(layer, (round(x * k), round(y * k)), round(r * k), 255, -1, cv2.LINE_8)
            cv2.circle(layer, (round(cx * k), round(cy * k)), round(cr * k), 0, -1, cv2.LINE_8)
            canvas = np.maximum(canvas, layer)
    return cv2.resize(canvas, (side, side), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


@dataclass
class LaneMark:
    lane: str
    box: tuple[float, float, float, float]
    score: float


class LaneFinder:
    def __init__(self):
        marks = np.stack([draw(lane, SIDE) for lane in LANES]).reshape(len(LANES), -1)
        marks -= marks.mean(axis=1, keepdims=True)
        marks /= np.linalg.norm(marks, axis=1, keepdims=True)
        # Centred and of length one, so a window's correlation with a mark is its sum of products over the window's
        # own spread; the window's mean drops out.
        self.marks = marks.reshape(len(LANES), SIDE, SIDE)

    def find(self, bgr: np.ndarray) -> list[LaneMark]:
        """Every lane mark in the picture, at any size from the smallest looked for."""
        light = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
        height, width = light.shape
        long_side = max(height, width)
        side = max(MIN_SIDE, MIN_SIDE_SHARE * long_side)
        found = []
        while side <= MAX_SIDE_SHARE * long_side:
            f = SIDE / side
            small = cv2.resize(light, (max(SIDE, round(width * f)), max(SIDE, round(height * f))),
                               interpolation=cv2.INTER_AREA if f < 1 else cv2.INTER_LINEAR)
            found += self._scale(small, small.shape[1] / width)
            side *= SCALE_STEP
        found.sort(key=lambda m: -m[0])
        kept: list[LaneMark] = []
        for score, lane, box in found:
            if all(_overlap(box, k.box) < 0.3 for k in kept):
                kept.append(LaneMark(lane, box, score))
        return kept

    def _scale(self, small: np.ndarray, scale: float) -> list:
        rows, cols = small.shape[0] - SIDE + 1, small.shape[1] - SIDE + 1
        corner = dict(anchor=(0, 0), borderType=cv2.BORDER_REPLICATE)
        sums = cv2.boxFilter(small, -1, (SIDE, SIDE), normalize=False, **corner)[:rows, :cols]
        squares = cv2.boxFilter(small * small, -1, (SIDE, SIDE), normalize=False, **corner)[:rows, :cols]
        count = SIDE * SIDE
        spread = np.maximum(squares - sums * sums / count, 0)
        # Plain windows (a black band, a flat plate) have no drawing to compare.
        plain = spread < (MIN_CONTRAST ** 2) * count
        norm = np.sqrt(np.maximum(spread, 1e-9))
        maps = np.stack([cv2.filter2D(small, -1, mark, **corner)[:rows, :cols] for mark in self.marks]) / norm
        best = maps.max(axis=0)
        best[plain] = 0
        ys, xs = np.nonzero((best >= ACCEPT) & (best >= cv2.dilate(best, np.ones((3, 3)))))
        at = np.sort(maps[:, ys, xs], axis=0)
        which = maps[:, ys, xs].argmax(axis=0)
        return [(float(at[-1, i]), LANES[which[i]], (x / scale, y / scale, SIDE / scale, SIDE / scale))
                for i, (y, x) in enumerate(zip(ys, xs)) if at[-1, i] - at[-2, i] >= MARGIN]


def pair(names: list[tuple[float, float, float, float]], marks: list[LaneMark], limit: int = 10) -> list[int | None]:
    """For each name box, the index of its mark, or None: one mark per name, all pairs together closest. Only the marks
    of the broadcast's own set, the size of the strongest and nearly as strong, are given to names, and a weaker mark
    counts as farther."""
    strongest = max(marks, key=lambda m: m.score, default=None)
    near = [m for m in range(len(marks)) if any(_gap(box, marks[m].box) <= REACH * marks[m].box[2] for box in names)
            and _of_set(marks[m], strongest)]
    order = sorted(near, key=lambda m: -marks[m].score)[:limit]
    if not names or not order:
        return [None] * len(names)
    # What a name costs when it goes without a mark: as much as the farthest mark it may still take.
    cost = np.full((len(names), len(order)), np.inf)
    alone = np.zeros(len(names))
    for n, box in enumerate(names):
        for c, m in enumerate(order):
            mark = marks[m].box
            reach = REACH * mark[2]
            gap = _gap(box, mark)
            if gap <= reach:
                cost[n, c] = gap + WEAKER * mark[2] * (strongest.score - marks[m].score)
        alone[n] = REACH * max((marks[m].box[2] for m in order), default=1)
    # Fewest total over every way to give marks to names (each mark to one name at most), by the marks taken so far.
    best = {0: (0.0, ())}
    for n in range(len(names)):
        step: dict[int, tuple[float, tuple]] = {}
        for taken, (total, chosen) in best.items():
            options = [(alone[n], None)] + [(cost[n, c], c) for c in range(len(order))
                                            if np.isfinite(cost[n, c]) and not taken >> c & 1]
            for extra, c in options:
                key = taken if c is None else taken | 1 << c
                value = (total + extra, chosen + (c,))
                if key not in step or value[0] < step[key][0]:
                    step[key] = value
        best = step
    _, chosen = min(best.values(), key=lambda v: v[0])
    return [None if c is None else order[c] for c in chosen]


def _of_set(mark: LaneMark, strongest: LaneMark) -> bool:
    side = strongest.box[2]
    return mark.score >= strongest.score - SET_SCORE and side / SET_SIZE <= mark.box[2] <= side * SET_SIZE


def _gap(a, b) -> float:
    """Distance between two boxes: zero when they touch or overlap."""
    dx = max(0.0, max(a[0], b[0]) - min(a[0] + a[2], b[0] + b[2]))
    dy = max(0.0, max(a[1], b[1]) - min(a[1] + a[3], b[1] + b[3]))
    return float(np.hypot(dx, dy))


def _overlap(a, b) -> float:
    ox = max(0.0, min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0]))
    oy = max(0.0, min(a[1] + a[3], b[1] + b[3]) - max(a[1], b[1]))
    return ox * oy / min(a[2] * a[3], b[2] * b[3])
