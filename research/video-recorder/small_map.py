"""Where the heroes stand on the small map of a broadcast frame.

The small map lies in the top left corner at a place and size of each overlay. find_map() finds it from the river, the
only large teal shape on it: the river's outline (RIVER, percent of the map) is laid over the teal pixels of several
frames of a game at every size, and the best fit gives the map's square. heroes() then finds the portraits by their
rings: blue and red for the teams, green for the hero the camera follows.

Places are the codes the game's map keeps (frontend/packages/ui/src/lib/fight-places.ts), by percent of the map, blue
base at the bottom left.
"""

from __future__ import annotations

import math

import cv2
import numpy as np

# The two halves of the river, percent of the map.
RIVER = (
    ((15, 12), (10, 19), (14, 19), (19, 24), (22, 28), (21, 36), (26, 37), (31, 46), (45, 47), (46, 42), (43, 41),
     (40, 34), (29, 34), (24, 21), (18, 18), (18, 12)),
    ((52, 54), (51, 56), (55, 60), (56, 66), (66, 66), (71, 73), (73, 78), (80, 88), (82, 88), (88, 83), (88, 81),
     (84, 81), (79, 77), (76, 66), (71, 63), (68, 54), (60, 55), (56, 52)),
)
TEAL = ((84, 110, 70), (96, 255, 170))
SIZES = range(240, 421, 4)  # of the map's side, in pixels of a 1080p frame
MIN_FIT = 0.45
RINGS = {
    "BLUE": (((97, 100, 120), (114, 255, 255)),),
    "RED": (((0, 110, 105), (7, 255, 255)), ((170, 110, 105), (180, 255, 255))),
    "CAMERA": (((36, 90, 110), (64, 255, 255)),),
}
RADII = (0.056, 0.060, 0.064)  # of a portrait's ring, part of the map's side
MIN_RING = 0.33  # share of a ring's circle that has its colour, less that of the ground around it
# Portraits cover each other in a fight, and a tower or a minion makes half a ring too: what shows less than a whole
# ring is a portrait only if the map's own ground does not show inside it.
GROUND = (((95, 20, 30), (125, 120, 125)), ((84, 110, 70), (96, 255, 170)))
MIN_FACE = 0.62  # share of a portrait's inside that is not ground
# With the map as it looks most of the game to compare with, towers and ground are known: what is new and as wide as a
# portrait is one, even when others leave only an arc of its ring to see.
MOVED = 45  # how far a pixel's colour is from the usual one
MIN_MOVED = 0.8  # share of a portrait's inside that is new
MIN_ARC = 0.2  # the share of its ring then needed
EDGE = 1.5  # percent of the map: no hero stands closer to its edge, a plate of the broadcast beside it may seem to
MIN_CORNERS = 12
TEAM = 5


def teal(corner: np.ndarray) -> np.ndarray:
    return (cv2.inRange(cv2.cvtColor(corner, cv2.COLOR_BGR2HSV), *TEAL) > 0).astype(np.float32)


def river(side: int) -> np.ndarray:
    drawn = np.zeros((side, side), np.float32)
    for half in RIVER:
        cv2.fillPoly(drawn, [np.round(np.array(half) * side / 100).astype(np.int32)], 1.0)
    return drawn


def find_map(corners: list[np.ndarray]) -> tuple[int, int, int, float] | None:
    """(x, y, side, fit) of the map in the top left corners of a game's frames, or None."""
    if not corners:
        return None
    seen = np.mean([teal(c) for c in corners], axis=0)
    pad = 12  # a map that starts at the frame's edge may be cut a little
    seen = cv2.copyMakeBorder(seen, pad, pad, pad, pad, cv2.BORDER_CONSTANT)
    small = cv2.resize(seen, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA)
    best = None
    for side in SIZES:
        drawn = cv2.resize(river(side), None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA)
        if drawn.shape[0] > small.shape[0] or drawn.shape[1] > small.shape[1]:
            break
        fit = cv2.matchTemplate(small, drawn, cv2.TM_CCOEFF_NORMED)
        _, top, _, at = cv2.minMaxLoc(fit)
        if best is None or top > best[3]:
            best = (at[0] * 2 - pad, at[1] * 2 - pad, side, float(top))
    return best if best and best[3] >= MIN_FIT else None


def circle(radius: float, low: float, high: float, size: int) -> np.ndarray:
    """A kernel that averages the pixels from `low` to `high` away from a circle of this radius."""
    yy, xx = np.mgrid[-size:size + 1, -size:size + 1]
    away = np.hypot(xx, yy) - radius
    kernel = ((away >= low) & (away <= high)).astype(np.float32)
    return kernel / kernel.sum()


def usual(corners: list[np.ndarray]) -> np.ndarray | None:
    """The map without what moves on it, from frames all over a game; None when they are too few to tell."""
    return np.median(np.stack(corners), axis=0).astype(np.uint8) if len(corners) >= MIN_CORNERS else None


def heroes(corner: np.ndarray, square: tuple[int, int, int],
           still: np.ndarray | None = None) -> list[tuple[str, float, float, float]]:
    """(BLUE | RED | CAMERA, x, y in percent of the map, how sure) of every portrait found. `still` is the usual() map."""
    x0, y0, side = square[:3]
    size = int(RADII[-1] * side) + 9
    # Only the map itself: a red plate of the broadcast along its edge is no ring. A portrait that hangs over the edge
    # is judged by the part of its ring that lies on the map.
    top, left = max(0, y0), max(0, x0)
    part = corner[top:y0 + side, left:x0 + side]
    hsv = cv2.cvtColor(part, cv2.COLOR_BGR2HSV)
    gap = 0.55 * RADII[1] * side
    disc = circle(0.0, 0.0, 0.8 * RADII[1] * side, size)
    ground = np.zeros(hsv.shape[:2], np.uint8)
    for low, high in GROUND:
        ground |= cv2.inRange(hsv, low, high)
    ground = cv2.copyMakeBorder((ground > 0).astype(np.float32), size, size, size, size, cv2.BORDER_CONSTANT)
    face = 1 - cv2.filter2D(ground, -1, disc, borderType=cv2.BORDER_CONSTANT)
    moved = None
    if still is not None:
        new = cv2.absdiff(part, still[top:y0 + side, left:x0 + side]).max(axis=2) > MOVED
        new = cv2.copyMakeBorder(new.astype(np.float32), size, size, size, size, cv2.BORDER_REPLICATE)
        moved = cv2.filter2D(new, -1, disc, borderType=cv2.BORDER_CONSTANT)
    on_map = cv2.copyMakeBorder(np.ones(hsv.shape[:2], np.float32), size, size, size, size, cv2.BORDER_CONSTANT)
    found = []
    for team, ranges in RINGS.items():
        mask = np.zeros(hsv.shape[:2], np.uint8)
        for low, high in ranges:
            mask |= cv2.inRange(hsv, low, high)
        mask = cv2.copyMakeBorder((mask > 0).astype(np.float32), size, size, size, size, cv2.BORDER_CONSTANT)
        share = None
        for radius in RADII:
            line = circle(radius * side, -0.8, 0.8, size)
            ring = cv2.filter2D(mask, -1, line, borderType=cv2.BORDER_CONSTANT)
            ring /= np.maximum(cv2.filter2D(on_map, -1, line, borderType=cv2.BORDER_CONSTANT), 0.6)
            around = cv2.filter2D(mask, -1, circle(radius * side, 4, 7, size), borderType=cv2.BORDER_CONSTANT)
            value = ring - 0.6 * around
            share = value if share is None else np.maximum(share, value)
        sure = (face >= MIN_FACE) & (share >= MIN_RING)
        if moved is not None:
            sure = sure & (moved >= MIN_MOVED / 2) | (moved >= MIN_MOVED) & (share >= MIN_ARC)
        share[~sure] = -1.0
        while True:
            _, best, _, (px, py) = cv2.minMaxLoc(share)
            if best <= 0:
                break
            found.append((team, px - size + left, py - size + top, float(best)))
            cv2.circle(share, (px, py), max(1, round(gap)), -1.0, -1)
    kept: list[tuple[str, float, float, float]] = []
    for hero in sorted(found, key=lambda h: -h[3]):
        # One portrait has one ring: a weaker one almost on the same centre is its echo, an arc even further from it.
        apart = gap if hero[3] >= MIN_RING else 1.6 * gap
        if sum(k[0] == hero[0] for k in kept) < (1 if hero[0] == "CAMERA" else TEAM) \
                and all(math.hypot(hero[1] - k[1], hero[2] - k[2]) >= apart for k in kept):
            kept.append(hero)
    places = [(team, (px - x0) * 100 / side, (py - y0) * 100 / side, sure) for team, px, py, sure in kept]
    return [h for h in places if EDGE <= h[1] <= 100 - EDGE and EDGE <= h[2] <= 100 - EDGE]


PITS = {"hang-rong": (67.1, 71.9), "hang-caesar": (32.9, 28.1)}
PIT = 8.0  # how far from its middle a pit reaches
BASES = {"nha-xanh": ((0, 68), (12, 70), (22, 80), (30, 88), (32, 100), (0, 100)),
         "nha-do": ((100, 32), (88, 30), (78, 20), (70, 12), (68, 0), (100, 0))}
LANES = {"duong-giua": ((12, 88), (88, 12)),
         "duong-rong": ((12, 96.5), (82.5, 96.5), (92.4, 92.4), (96.5, 82.5), (96.5, 12)),
         "duong-caesar": ((3.5, 88), (3.5, 17.5), (7.6, 7.6), (17.5, 3.5), (88, 3.5))}
LANE = {"duong-giua": 5.5, "duong-rong": 8.0, "duong-caesar": 8.0}  # half the width a lane is played over
WATER = 5.0  # half the river's width
RIVERBED = ((8, 8), (92, 92))


def from_line(x: float, y: float, line) -> float:
    """How far a point is from a line of several pieces."""
    best = math.inf
    for (x0, y0), (x1, y1) in zip(line, line[1:]):
        along = ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2)
        along = min(1.0, max(0.0, along))
        best = min(best, math.hypot(x - x0 - along * (x1 - x0), y - y0 - along * (y1 - y0)))
    return best


def inside(x: float, y: float, area) -> bool:
    return cv2.pointPolygonTest(np.array(area, np.float32), (float(x), float(y)), False) >= 0


def place(x: float, y: float) -> str:
    """The code of the place a point of the map lies in."""
    for code, (px, py) in PITS.items():
        if math.hypot(x - px, y - py) <= PIT:
            return code
    for code, area in BASES.items():
        if inside(x, y, area):
            return code
    for code, line in LANES.items():
        if from_line(x, y, line) <= LANE[code]:
            return code
    if from_line(x, y, RIVERBED) <= WATER:
        return "song"
    # The mid lane parts the map into the Slayer's side and the Dragon's, the river into blue's and red's.
    dragon = x + y > 100
    blue = y > x
    return f"rung-{'xanh' if blue else 'do'}-{'rong' if dragon else 'caesar'}"


NEAR = 20.0  # percent of the map: how far from each other the heroes of one fight stand


def meeting(seen: list[tuple[str, float, float, float]]) -> tuple[float, float, int, int, float] | None:
    """(x, y, blue heroes, red heroes, weight) where the most heroes of both teams stand together, or None.

    The hero the camera follows shows a green ring in place of its team's: it counts for the team that lacks one there,
    and its place counts more, since the broadcast follows the fight. Where no two teams meet, a team standing together
    (the winners, right after) tells the place too, with little weight.
    """
    best = None
    for _, cx, cy, _ in seen:
        group = [h for h in seen if math.hypot(h[1] - cx, h[2] - cy) <= NEAR]
        count = {team: sum(h[0] == team for h in group) for team in RINGS}
        blue, red, camera = count["BLUE"], count["RED"], count["CAMERA"]
        x = sum(h[1] for h in group) / len(group)
        y = sum(h[2] for h in group) / len(group)
        if not (blue and red) and place(x, y) == ("nha-xanh" if blue else "nha-do"):
            continue  # a team alone in its own base comes back to life there
        if camera and blue <= red:
            blue += 1
        elif camera:
            red += 1
        if blue and red:
            weight = 2.0 * min(blue, red) + 0.5 * max(blue, red) + 1.5 * bool(camera)
        elif len(group) >= 3:
            weight = 0.25 * len(group)
        else:
            continue
        if best is None or weight > best[4]:
            best = (x, y, blue, red, weight)
    return best
