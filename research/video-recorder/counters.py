"""The towers, dragons, Dark Slayers and bosses each team has taken, from the counters beside the kills.

Every overlay keeps them in one row on both sides of the clock, at places that never move while the row stays the same
(ROWS, by the look kill_score.py found). Two ways of counting the boss of the late game are seen. Overlays of their own
make room for one more counter at 15:00, and the other counters move outwards. The game's own bar has no such counter:
it adds a boss to the Dark Slayers, so a Dark Slayer taken from 15:00 on is a boss there, since the last of them leaves
the map by 14:00.
"""

from __future__ import annotations

import numpy as np

import kill_score
import score_line
from games import BOSS_AT

LAST_SLAYER = 840  # second of the game from which no Dark Slayer or dragon stands on the map
KINDS = ("TOWER", "DRAGON", "SLAYER", "BOSS")
HALF = (13, 13)  # half the width and the height of the cut around a counter: its icon may stand right beside it
MOST = {"TOWER": 12, "DRAGON": 9, "SLAYER": 9, "BOSS": 9}  # no team takes more in a game
SIZES = (1.0, 1.12)  # of the counters' digits on the game's own bar: 2025's broadcasts drew it larger
PROBED = 40  # cuts that tell which row and size a game has
MIN_READ = 0.6  # share of a game's frames in which a counter must be read: with fewer the row is not where it should be
FEW = 5
LANE = 3  # towers of a lane: the base can be hit only once all of one lane are down
TOWERS = 9  # of a team
LOOSE = 45  # something taken at a second known no better than this is put where the new number was first seen
OBJECTIVES = {"TOWER": "TURRET", "DRAGON": "ABYSSAL_DRAGON", "SLAYER": "DARK_SLAYER", "BOSS": "BOSS"}

# Each row: the seconds of the game it is shown in, then the middle of each counter from the clock's centre, as
# kind: (blue x, red x, y).
Row = tuple[float, float, dict[str, tuple[float, float, float]]]
ROWS: dict[str, tuple[tuple[Row, ...], ...]] = {
    "kill": ((
        (0, BOSS_AT, {"DRAGON": (-299, 294, 46), "SLAYER": (-230.5, 225.5, 46), "TOWER": (-161.5, 156.5, 46)}),
        (BOSS_AT, 1e9, {"DRAGON": (-308, 302.5, 46), "SLAYER": (-257.5, 252, 46), "TOWER": (-206, 201, 46),
                        "BOSS": (-87.5, 82, 46)}),
    ),),
    # The league of Vietnam changed its overlay twice in the winter of 2026; only the last one counts the boss apart.
    "middle": (((
        0, 1e9, {"DRAGON": (-358.5, 391.5, 18), "SLAYER": (-289, 317.5, 18), "TOWER": (-216, 250.5, 18)}),
    ), (
        (0, 1e9, {"DRAGON": (-353.5, 354.5, 35), "SLAYER": (-274, 272, 35), "TOWER": (-193.5, 193.5, 35)}),
    ), (
        (0, BOSS_AT, {"SLAYER": (-279, 279.5, 35.5), "DRAGON": (-369.5, 369.5, 35.5), "TOWER": (-189, 189.5, 35.5)}),
        (BOSS_AT, 1e9, {"SLAYER": (-305.5, 306, 35.5), "DRAGON": (-378, 378, 35.5), "TOWER": (-232.5, 233, 35.5),
                        "BOSS": (-87.5, 88, 39.5)}),
    ),),
    # The leagues of 2026, the Premier League of 2026, and the leagues of 2025 draw the game's bar in three widths.
    "versus": (
        ((0, 1e9, {"DRAGON": (-361, 401, 24), "SLAYER": (-293.5, 330.5, 24), "TOWER": (-235.5, 260, 24)}),),
        ((0, 1e9, {"DRAGON": (-335, 372.5, 21.5), "SLAYER": (-273.5, 307.5, 21.5), "TOWER": (-218.5, 242.5, 21.5)}),),
        ((0, 1e9, {"DRAGON": (-379.5, 421.5, 25.5), "SLAYER": (-309.5, 349, 25.5), "TOWER": (-247.5, 273.5, 25.5)}),),
    ),
}


def shown_at(variant: tuple[Row, ...], second: float) -> dict[str, tuple[float, float, float]]:
    return next(row for begin, end, row in variant if begin <= second < end)


def cuts_of(bar: np.ndarray, place: tuple[float, float], where: tuple[float, float, float]) -> list[np.ndarray]:
    """The cut around the blue and the red counter."""
    (cx, cy), (blue, red, y) = place, where
    return [kill_score.cut(bar, cx + x - HALF[0], cx + x + HALF[0], cy + y - HALF[1], cy + y + HALF[1])
            for x in (blue, red)]


Places = list[tuple[int, str, list[np.ndarray]]]  # (frame, kind, its blue and its red cut)


def read(scores: kill_score.KillScores, bars: list[np.ndarray], seconds: list[float], look: str,
         place: tuple[float, float]) -> list[dict[str, tuple[dict, dict]]]:
    """What each frame's counters may show, kind by kind: (blue, red) numbers and what believing each costs, as
    KillScores.read gives the kills. `seconds` are those of the game, which tell the row that is shown."""
    found = [[(i, kind, cuts_of(bar, place, where)) for i, (bar, second) in enumerate(zip(bars, seconds))
              for kind, where in shown_at(variant, second).items()] for variant in ROWS[look]]
    places, pairs = by_digits(found) if look == "versus" else by_text(scores, found)
    rows: list[dict] = [{} for _ in bars]
    for (i, kind, _), pair in zip(places, pairs):
        rows[i][kind] = pair
    return rows


def by_text(scores: kill_score.KillScores, found: list[Places]) -> tuple[Places, list[tuple[dict, dict]]]:
    """The overlays' own rows, read by the recognizer: the row in which it finds the most numbers is the game's."""
    read = [(places, scores.pairs([(cuts, ("LIGHT", "LIGHT")) for _, _, cuts in places])) for places in found]
    return max(read, key=lambda row: sum(bool(blue and red) for blue, red in row[1]))


def by_digits(found: list[Places]) -> tuple[Places, list[tuple[dict, dict]]]:
    """The game's own bar has one typeface: the row and the size its digits fit best are the game's."""
    def fit(choice: tuple[Places, float]) -> float:
        cuts = [cut for _, _, pair in choice[0] for cut in pair]
        return sum(kill_score.best_fit(cut, "LIGHT", choice[1]) for cut in cuts[::max(1, len(cuts) // PROBED)])
    places, size = max(((places, size) for places in found for size in SIZES), key=fit)
    return places, [tuple(kill_score.number(cut, "LIGHT", size) for cut in pair) for _, _, pair in places]


def share_read(rows: list[dict[str, tuple[dict, dict]]]) -> dict[str, float]:
    """The share of the frames that show a counter in which both teams' numbers were read. A counter shown in fewer
    than FEW frames, as a boss's in a game that ends soon after 15:00, tells nothing of how well it is read."""
    out = {}
    for kind in KINDS:
        seen = [row[kind] for row in rows if kind in row]
        if len(seen) >= FEW:
            out[kind] = round(sum(bool(blue and red) for blue, red in seen) / len(seen), 2)
    return out


def sure_towers(shown: int | None, lost: bool) -> int | None:
    """The towers a team has surely taken, by the number on the stats screen after the game.

    About one screen in six counts the base as one more tower, which only the winner can have taken. The winner's
    last one may so be no tower, unless it is needed to reach the base at all.
    """
    if shown is None or shown > TOWERS + (not lost):
        return None
    return shown if lost else max(shown - 1, min(shown, LANE))


def taken(seconds: list[float], rows: list[dict[str, tuple[dict, dict]]], towers: dict[str, int | None] | None = None,
          end: float | None = None) -> list[tuple[str, str, int, float, float]]:
    """(kind, side, how many, last second with the old number, first with the new one) of everything taken. `towers`
    are those each team has taken by the `end` of the game: the last of them often fall after the last frame."""
    out = []
    for kind in KINDS:
        for at, side in enumerate(("BLUE", "RED")):
            seen = [(second, row[kind][at]) for second, row in zip(seconds, rows) if kind in row]
            readings = [reading for _, reading in seen]
            line = score_line.fit(readings, most=MOST[kind], fast=1)
            out += score_line.gains(kind, side, [second for second, _ in seen], readings, line,
                                    start=BOSS_AT if kind == "BOSS" else 0, end=end,
                                    final=(towers or {}).get(side) if kind == "TOWER" else None)
    return sorted((named(event) for event in out if possible(event)), key=lambda event: event[4])


def possible(event: tuple[str, str, int, float, float]) -> bool:
    """No dragon is left to take once the bosses come."""
    return event[0] != "DRAGON" or event[3] < BOSS_AT


def named(event: tuple[str, str, int, float, float]) -> tuple[str, str, int, float, float]:
    """A Dark Slayer taken once the last of them has left the map was a boss."""
    kind, side, added, first, last = event
    late = last >= BOSS_AT and (first + last) / 2 >= (LAST_SLAYER + BOSS_AT) / 2
    return ("BOSS", side, added, first, last) if kind == "SLAYER" and late else event


def timeline(events: list[tuple[str, str, int, float, float]], duration: int | None) -> list[dict]:
    """What was taken as the game's TimelineEvent JSON, one for each, in the order of the clock. Pages list fights and
    objectives together, so their ids differ from those of fights ("auto-1")."""
    out = []
    for kind, side, added, first, last in events:
        at = round(last if last - first > LOOSE else (first + last) / 2)
        out += [(at if duration is None else min(at, duration), side, OBJECTIVES[kind])] * added
    return [{"id": f"auto-o{k}", "atSeconds": at, "kind": "OBJECTIVE", "side": side, "objective": objective}
            for k, (at, side, objective) in enumerate(sorted(out, key=lambda event: event[0]), 1)]
