"""Places the item strips of a game whose board stands a few pixels off every lattice the recorder knows, or shows only
now and then. The known lattices are tried a little higher and lower on frames of the later game, where the slots hold
items; the one that reads the most items is then moved, each team's column by itself, to where it reads best."""

from __future__ import annotations

from typing import NamedTuple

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


class Tried(NamedTuple):
    """How a lattice reads a sample of frames, in the order lattices are weighed: whether it reads both teams well,
    whether it reads enough rows at all, the items and the rows read; then its name and its strips."""

    both: bool
    enough: bool
    items: int
    rows: int
    how: str
    strips: list[Strip]


def best(tried: list[Tried]) -> Tried:
    return max(tried, key=lambda t: t[:4])


def at_once(tried: list[Tried]) -> Tried | None:
    """The lattice taken without looking further: the one that reads the most items, when it reads both teams well. Not
    another one that does: where the most items stand in too few rows, a lattice still to be found may read more."""
    most = max(tried, key=lambda t: (t.items, t.rows))
    return most if most.both else None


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
    late = frames[int(len(frames) * LATE):]
    boards = [(name, strips) for name, strips in boards if len(strips) == 2 * ROWS]
    best, name, base, seen = 0, None, None, []
    for looks in LOOKS:
        sample = [frame for _, frame in late[::max(1, len(late) // looks)]]
        for how, board in boards:
            for lift in LIFTS:
                strips = moved(board, dy=lift)
                counts = [clear_items(reader, frame, [strips[r] for r in PROBES]) for frame in sample]
                total = sum(n for n in counts if n >= CHANCE)
                if total > best:
                    best, name, base = total, how, strips
                    seen = [sample[k] for k in sorted(range(len(sample)), key=lambda k: -counts[k])]
        if best >= ENOUGH:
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
