"""A team's kills through a game, from single readings of the score that may be wrong or missing. The counters of what
it has taken (counters.py) are read the same way.

Kills only grow. fit() finds the growing line that disagrees least with the readings of one side. A reading is the
numbers a frame may show and what believing each costs (kill_score.py); a number it does not hold costs 1, growth costs
a little, so a lone "4" among "14" is a misreading and not a jump. gains() turns the line into the events fights.py
groups: how many lives were taken between the last frame that still showed the old number and the first that showed the
new one.
"""

from __future__ import annotations

MOST = 60  # kills of one team in one game
GROWTH = 0.04  # cost of each kill
LEAP = 0.25  # cost of each kill beyond those that one step may well bring (`fast`)
FAST = 5
BELIEVED = 0.5  # a frame whose reading holds the line's number at no more than this cost shows it
LATE = 45  # seconds before the end of the game within which its last kills may have gone unseen
FINAL = 2.0  # cost of a line that does not end at the team's known kills


def fit(readings: list[dict[int, float]], final: int | None = None, most: int = MOST,
        fast: int = FAST) -> list[int]:
    """The team's kills at each frame, in the order of the clock."""
    if not readings:
        return []
    top = max([v for r in readings for v in r if v <= most] + [final or 0]) + 1
    cost = [GROWTH * v + LEAP * max(0, v - fast) for v in range(top)]
    came: list[list[int]] = []
    for step, reading in enumerate(readings):
        if step:
            new, back = [], []
            for v in range(top):
                best = min(range(v + 1),
                           key=lambda u: cost[u] + GROWTH * (v - u) + LEAP * max(0, v - u - fast))
                new.append(cost[best] + GROWTH * (v - best) + LEAP * max(0, v - best - fast))
                back.append(best)
            cost = new
            came.append(back)
        if reading:
            cost = [c + min(1.0, reading.get(v, 1.0)) for v, c in enumerate(cost)]
    if final is not None:
        # The last frame may come before the last kills.
        cost = [c + (0.0 if v == final else FINAL if v > final else min(FINAL, 0.3 * (final - v)))
                for v, c in enumerate(cost)]
    value = min(range(top), key=lambda v: cost[v])
    line = [value]
    for back in reversed(came):
        value = back[value]
        line.append(value)
    return line[::-1]


def gains(kind: str, side: str, clocks: list[float], readings: list[dict[int, float]], line: list[int],
          start: float = 0.0, end: float | None = None,
          final: int | None = None) -> list[tuple[str, str, int, float, float]]:
    """(kind, side, how many, last second with the old number, first second with the new one) of every growth.

    The last frame often comes before the fight that ends the game: with the game's `end` and the team's `final` kills
    known, those it lacks were taken between the two.
    """
    out = []
    known, at = 0, start  # the newest frame whose own reading lies on the line
    for clock, reading, v in zip(clocks, readings, line):
        if reading.get(v, 1.0) > BELIEVED:
            continue
        if v > known:
            out.append((kind, side, v - known, at, clock))
        known, at = v, clock
    if end is not None and final is not None and 0 < final - known <= FAST and 0 < end - at <= LATE:
        out.append((kind, side, final - known, at, end))
    return out
