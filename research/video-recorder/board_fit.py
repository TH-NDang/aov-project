"""Places the item strips of a game whose board stands a few pixels off every lattice the recorder knows, or shows only
now and then. The known lattices are tried a little higher and lower on frames of the later game, where the slots hold
items; the one that reads the most items is then moved, each team's column by itself, to where it reads best."""

from __future__ import annotations

import numpy as np

from grid import SLOTS, Strip

ROWS = 5
# An item counts here only when it is read without doubt: a wrong place still resembles something.
CLEAR = 0.58
CLEAR_MARGIN = 0.12
# The slots are nearly empty at first, so the frames before this share of the game say little.
LATE = 0.4
# Frames looked at: few where the board stands all game, more where it is only shown now and then.
LOOKS = (6, 30)
# One row of each team is enough to tell whether a lattice meets the board; fewer items on one frame are chance.
PROBES = (1, ROWS + 1)
CHANCE = 3
ENOUGH = 14
LEAST = 8
LIFTS = (-3.0, 0.0, 3.0)
ASIDE = (-2.0, 0.0, 2.0)
UP = (-1.5, 0.0, 1.5)
BEST_FRAMES = 3


def moved(strips: list[Strip], dx: float = 0.0, dy: float = 0.0) -> list[Strip]:
    return [Strip(s.x0 + dx, s.y + dy, s.pitch, s.side, s.seen,
                  portrait=s.portrait and (s.portrait[0] + dx, s.portrait[1] + dy, s.portrait[2])) for s in strips]


def clear_items(reader, frame, strips: list[Strip]) -> int:
    """How many slots of the strips show an item beyond doubt."""
    readings = reader.read(frame, [b for s in strips for b in s.boxes()])
    return sum(1 for _, score, margin in readings if score >= CLEAR and margin >= CLEAR_MARGIN)


def fit(reader, frames: list[tuple], boards: list[tuple[str, list[Strip]]]):
    """(strips, name of the board they come from), or None when no board meets the frames. Each board has ten strips,
    the left column first, from the top down."""
    first = int(len(frames) * LATE)
    boards = [(name, strips) for name, strips in boards if len(strips) == 2 * ROWS]
    best, name, base, seen = 0, None, None, []
    # The frames of the early game last: a broadcast may show its board there alone.
    for looks, pool in [(n, frames[first:]) for n in LOOKS] + [(LOOKS[-1], frames[:first])]:
        sample = [frame for _, frame in pool[::max(1, len(pool) // looks)]]
        for how, board in boards:
            for lift in LIFTS:
                strips = moved(board, dy=lift)
                counts = [clear_items(reader, frame, [strips[r] for r in PROBES]) for frame in sample]
                total = sum(n for n in counts if n >= CHANCE)
                if total > best:
                    best, name, base = total, how, strips
                    seen = [sample[k] for k in sorted(range(len(sample)), key=lambda k: -counts[k])]
        if best >= (ENOUGH if looks == LOOKS[0] else LEAST):
            break
    if best < LEAST:
        return None

    out = []
    for column in (base[:ROWS], base[ROWS:]):
        def items(move):
            probe = moved([column[1], column[3]], *move)
            return sum(clear_items(reader, frame, probe) for frame in seen[:BEST_FRAMES])

        moves = [(dx, dy) for dx in ASIDE for dy in UP]
        out += moved(column, *max(moves, key=lambda m: (items(m), -abs(m[0]) - abs(m[1]))))
    return out, name


# A slot says where the board stands when its item is as good as named and fits at one place.
PLACED = 0.5
PLACED_MARGIN = 0.1
FEWEST = 12
REACHES = (1.5, 1.0, 1.0, 0.5)
# Broadcasts of 2021 draw the slots of one team wider apart than those of the other. A team's slots tell their own
# spacing when this many hold an item, over this many columns.
OWN_SPACING = (8, 4)


def settle(reader, frames: list, strips: list[Strip]) -> list[Strip]:
    """The strips moved to where the items themselves stand on the frames: lines through all slots give the first column
    and the slot pitch of each team, the first row, the step between rows and the slot side. The strips as given when
    too few slots hold an item."""
    for reach in REACHES:
        seen = []
        for frame in frames:
            boxes = [(r, k, b) for r, s in enumerate(strips) for k, b in enumerate(s.boxes())]
            for (r, k, _), (_, score, margin, x, y, side) in zip(boxes, reader.placed(frame, [b for *_, b in boxes],
                                                                                       reach)):
                if score >= PLACED and margin >= PLACED_MARGIN:
                    seen.append((r // ROWS, r % ROWS, k, x + side / 2, y + side / 2, side))
        if len(seen) < FEWEST or len({s[0] for s in seen}) < 2 or len({s[1] for s in seen}) < 2:
            return strips
        team, row, slot, x, y, sides = np.array(seen, np.float64).T
        firsts, pitches = _across(team, slot, x)
        down = _line(np.stack([np.ones(len(row)), row], 1), y)
        side = float(np.median(sides))
        before = np.array([strips[0].pitch, strips[ROWS].pitch])
        if np.abs(pitches - before).max() > 2 or abs(down[1] - (strips[1].y - strips[0].y)) > 2:
            return strips
        strips = [Strip(float(firsts[t] - side / 2), float(down[0] + down[1] * r - side / 2), float(pitches[t]), side,
                        SLOTS, portrait=strips[t * ROWS + r].portrait) for t in (0, 1) for r in range(ROWS)]
    return strips


def _across(team, slot, x) -> tuple[np.ndarray, np.ndarray]:
    """The middle of the first slot and the pitch of both teams."""
    sides = [team == 0, team == 1]
    if all(side.sum() >= OWN_SPACING[0] and len(set(slot[side])) >= OWN_SPACING[1] for side in sides):
        lines = np.array([_line(np.stack([np.ones(side.sum()), slot[side]], 1), x[side]) for side in sides])
        return lines[:, 0], lines[:, 1]
    first, second, pitch = _line(np.stack([*sides, slot], 1).astype(np.float64), x)
    return np.array([first, second]), np.array([pitch, pitch])


def _line(a, b):
    """Least squares, once more without the points far off the first line."""
    out = np.linalg.lstsq(a, b, rcond=None)[0]
    off = np.abs(a @ out - b)
    keep = off <= max(1.0, 2.5 * float(np.median(off)))
    if keep.sum() > a.shape[1] + 3 and np.linalg.matrix_rank(a[keep]) == a.shape[1]:
        out = np.linalg.lstsq(a[keep], b[keep], rcond=None)[0]
    return out


# A column of slots beside a team's six holds items too when it is filled at least this often, as a share of the
# first of the six.
BESIDE = 0.4


def in_step(reader, frames: list, strips: list[Strip]) -> tuple[list[Strip], tuple[int, int]]:
    """The strips moved by whole slots where they stand beside their team's own: items stand left of the first slot, and
    more of them than in the last one. The last slot of a board that stands right is not given up for the marks beside
    it, such as the lanes of its players. Also how many slots each team moved."""
    gone = []
    for team in (0, 1):
        moves = 0
        while moves > -3:
            column = strips[team * ROWS:(team + 1) * ROWS]
            pitch = column[0].pitch
            if team == 1 and column[0].x0 - pitch < strips[0].x0 + (SLOTS - 0.5) * pitch:
                break
            left, first, last = (sum(_clear(reader, frame, [(s.x0 + k * pitch, s.y, s.side) for s in column])
                                     for frame in frames) for k in (-1, 0, SLOTS - 1))
            if left < max(3, BESIDE * first) or left <= last:
                break
            column = moved(column, dx=-pitch)
            strips = strips[:team * ROWS] + column + strips[(team + 1) * ROWS:]
            moves -= 1
        gone.append(moves)
    return strips, tuple(gone)


def in_rows(reader, frames: list, strips: list[Strip]) -> tuple[list[Strip], int]:
    """The strips moved by whole rows where a row of items stands above the first one or below the last, and the row at
    the other end holds fewer: the board has five rows, and the letters of a title beside it can pass for items. Also
    how many rows they moved."""
    step = strips[1].y - strips[0].y
    gone = 0
    for way in (-1, 1):
        while abs(gone) < ROWS - 1:
            top, bottom = [strips[0], strips[ROWS]], [strips[ROWS - 1], strips[-1]]
            edge, left = (top, bottom) if way < 0 else (bottom, top)
            beyond = sum(clear_items(reader, frame, moved(edge, dy=way * step)) for frame in frames)
            if beyond < CHANCE or beyond <= sum(clear_items(reader, frame, left) for frame in frames):
                break
            strips = moved(strips, dy=way * step)
            gone += way
    return strips, gone


def _clear(reader, frame, boxes) -> int:
    return sum(1 for _, score, margin in reader.read(frame, boxes) if score >= CLEAR and margin >= CLEAR_MARGIN)
