"""Finds the inventory strips of a broadcast's player panel from item icons the image reader found on several frames of
one game: icons of one size sit on a lattice of rows and evenly spaced columns, and a strip is up to six neighbouring
columns. Every strip is bound to the hero icon found most often beside it on its line."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass, field

import numpy as np

SLOTS = 6


@dataclass
class Strip:
    x0: float
    y: float
    pitch: float
    side: float
    seen: int = 0
    heroes: Counter = field(default_factory=Counter)
    # Where the panel draws the row's hero portrait, (x, y, size), when the lattice is a known one.
    portrait: tuple | None = None

    @property
    def hero(self):
        return self.heroes.most_common(1)[0][0] if self.heroes else None

    def boxes(self):
        return [(self.x0 + k * self.pitch, self.y, self.side) for k in range(SLOTS)]


# Pixels kept around the slots read: more than the search for an item moves and grows a window.
AROUND = 16


def around(boxes: list[tuple[float, float, float]]) -> tuple[int, int, int, int]:
    """(left, top, right, bottom) of the part of a frame that holds the square boxes (x, y, side) and what is around
    them. It starts at multiples of 16, so copies of it halved up to four times match those of the whole frame."""
    return (max(0, int(min(b[0] for b in boxes) - AROUND) // 16 * 16),
            max(0, int(min(b[1] for b in boxes) - AROUND) // 16 * 16),
            int(max(b[0] + b[2] for b in boxes) + 2 * AROUND),
            int(max(b[1] + b[2] for b in boxes) + 2 * AROUND))


def _clusters(values, tolerance):
    groups = []
    for v in sorted(values):
        if groups and v - groups[-1][-1] <= tolerance:
            groups[-1].append(v)
        else:
            groups.append([v])
    return groups


def strips(boxes: list[tuple[float, float, float, float]]) -> list[Strip]:
    """boxes: (x, y, w, h) of items found on frames of one layout. The panel's slot columns come from all rows and
    frames together; neighbouring columns make a strip of up to six, and two strips drawn side by side (the game's own
    observer panel) split at their widest gap."""
    if len(boxes) < 8:
        return []
    side = float(np.median([b[2] for b in boxes]))
    rows = [float(np.median(g)) for g in _clusters([b[1] for b in boxes], side * 0.25) if len(g) >= 3]
    near = [b for b in boxes if any(abs(b[1] - y) <= side * 0.25 for y in rows)]
    columns = [(float(np.median(g)), len(g)) for g in _clusters([b[0] for b in near], side * 0.3)]
    columns = [c for c, n in columns if n >= 2]
    if len(columns) < 2:
        return []
    gaps = np.diff(columns)
    usual = gaps[(gaps > side * 0.95) & (gaps < side * 1.6)]
    if len(usual) == 0:
        return []
    pitch = float(np.median(usual))
    runs = [[columns[0]]]
    for c in columns[1:]:
        if c - runs[-1][-1] <= pitch * 3.2:
            runs[-1].append(c)
        else:
            runs.append([c])
    # Both teams' strips of the game's own observer panel sit side by side and fill from their left end, so their
    # first columns are the ones nearly always seen: the right strip starts about six slots after the left one.
    done = []
    for run in runs:
        while run and (run[-1] - run[0]) / pitch > SLOTS - 0.5:
            right = [c for c in run if c > run[0] + (SLOTS - 0.5) * pitch]
            first = min(right, key=lambda c: abs(c - run[0] - SLOTS * pitch))
            done.append([c for c in run if c < first])
            run = [c for c in run if c >= first]
        if run:
            done.append(run)
    out = []
    for run in sorted(done):
        if len(run) < 3:
            continue
        x0 = run[0] if len(run) == SLOTS else run[0]
        step = float(np.median(np.diff(run))) if len(run) > 1 else pitch
        for y in rows:
            hits = [b for b in near if abs(b[1] - y) <= side * 0.25 and run[0] - step / 2 <= b[0] <= run[-1] + step / 2]
            if hits:
                out.append(Strip(x0, y, step, side, seen=len(run)))
    return out


def complete(found: list[Strip]) -> list[Strip]:
    """The strips of each panel column: rows where the column was seen, and rows missed between them at the same
    spacing; at most five rows a column, the ones seen most."""
    if not found:
        return []
    side = float(np.median([s.side for s in found]))
    out = []
    for column in _clusters([s.x0 for s in found], side * 0.5):
        mates = [s for s in found if min(column) - 1 <= s.x0 <= max(column) + 1]
        x0 = float(np.median([s.x0 for s in mates]))
        pitch = float(np.median([s.pitch for s in mates]))
        ys = sorted({round(s.y) for s in mates})
        steps = [b - a for a, b in zip(ys, ys[1:]) if b - a > side * 1.05]
        rows = list(ys)
        if steps:
            step = min(steps)
            step = float(np.median([d / round(d / step) for d in steps]))
            rows = []
            for a, b in zip(ys, ys[1:]):
                rows.append(a)
                n = round((b - a) / step)
                rows += [a + k * (b - a) / n for k in range(1, n)]
            rows.append(ys[-1])
        if len(rows) > 5:
            continue
        out.append([Strip(x0, float(y), pitch, side, seen=SLOTS) for y in rows])
    return [s for column in out for s in column]


def bind(found: list[Strip], heroes: list) -> None:
    """Each strip counts the hero icons found on its line nearest to it; heroes: (id, (x, y, w, h)) of many frames."""
    for hid, (x, y, w, h) in heroes:
        centre = x + w / 2
        line = [s for s in found if abs(y + h / 2 - (s.y + s.side / 2)) <= s.side * 0.6]
        if not line:
            continue

        def distance(s):
            left, right = s.x0, s.x0 + SLOTS * s.pitch
            return left - centre if centre < left else centre - right if centre > right else 0

        nearest = min(line, key=distance)
        nearest.heroes[hid] += 1


def native(width: int, height: int) -> list[Strip]:
    """The strips of the game's own observer panel (both teams side by side under the map), as Thai and Taiwanese
    broadcasts show it at full screen; measured on 1920x1080 frames."""
    k = width / 1920
    return [Strip(x * k, (842.5 + 35.7 * r) * k, 31.5 * k, 27 * k, seen=SLOTS)
            for x in (772.0, 963.5) for r in range(5)]


# The same panel at the other sizes and heights broadcasts have shown it: first slot of the left and of the right
# column, first row, step between rows, slot pitch, slot side; measured on 1920x1080 frames.
NATIVE_SIZES = {
    "native-large": (762.0, 963.5, 898.7, 37.6, 33.4, 28.0),  # Thai and Taiwanese leagues of 2024 and 2025
    "native-asl": (750.0, 965.0, 882.5, 40.4, 35.3, 29.3),  # AOV Star League, 2021 to 2024
    "native-asl-2022": (750.0, 965.0, 836.0, 40.2, 35.6, 29.3),  # its spring of 2022
    "native-small": (781.0, 961.5, 842.0, 34.0, 29.9, 25.5),  # first rounds of the Vietnamese league of spring 2026
}


def native_sizes(width: int, height: int) -> list[tuple[str, list[Strip]]]:
    k = width / 1920
    return [(name, [Strip(x * k, (top + step * r) * k, pitch * k, side * k, seen=SLOTS)
                    for x in (left, right) for r in range(5)])
            for name, (left, right, top, step, pitch, side) in NATIVE_SIZES.items()]


def w26(width: int, height: int, columns: tuple[float, float] = (650.7, 1077.7)) -> list[Strip]:
    """The strips of the panel the Vietnamese league broadcasts draw at the bottom, one team on each
    side of the middle; measured on 1920x1080 frames of 2026."""
    k = width / 1920
    return [Strip(x * k, y * k, 33.15 * k, 27 * k, seen=SLOTS)
            for x in columns for y in (877.0, 920.0, 962.0, 1004.0, 1046.0)]


def w26_lead(width: int, height: int) -> list[Strip]:
    """The same panel as some matches show it: the teams closer together, the gold lead of each lane between them."""
    return w26(width, height, (724.0, 1003.0))


def w26_stats(width: int, height: int) -> list[Strip]:
    """The strips of the stats panel the same league showed in its first rounds of 2026 (kills, gold and items of both
    teams in one table at the bottom middle); measured on 1920x1080 frames."""
    k = width / 1920
    return [Strip(x * k, y * k, 29.5 * k, 25.5 * k, seen=SLOTS, portrait=(px * k, (y - 1) * k, 27 * k))
            for x, px in ((784.2, 569.0), (961.3, 1322.0)) for y in (823.0, 856.0, 890.0, 924.0, 957.0)]


def aic26(width: int, height: int) -> list[Strip]:
    """The strips of the board along the bottom of the 2026 international championship's broadcast, items between the
    emblem and the gold on each side, each row with its hero's head in the middle; measured on 1920x1080 frames."""
    k = width / 1920
    return [Strip(x * k, y * k, 33.0 * k, 31 * k, seen=SLOTS, portrait=(px * k, (y - 1) * k, 32 * k))
            for x, px in ((322.5, 882.0), (1401.5, 1006.0)) for y in (879.0, 920.0, 961.0, 1002.0, 1043.0)]
