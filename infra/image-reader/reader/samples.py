"""Drawn icons and screens, for the self check of the image and for the tests: no game picture is needed for either."""

from __future__ import annotations

import cv2
import numpy as np


def icon(seed: int, side: int = 64) -> np.ndarray:
    """A square BGRA icon of random shapes on a two-colour gradient; one seed, one drawing."""
    rng = np.random.default_rng(seed)
    t = np.linspace(0, 1, side, dtype=np.float32)[:, None, None]
    top, bottom = rng.integers(0, 256, 3), rng.integers(0, 256, 3)
    picture = np.ascontiguousarray(np.broadcast_to(top * (1 - t) + bottom * t, (side, side, 3)).astype(np.uint8))
    for _ in range(int(rng.integers(4, 7))):
        colour = tuple(int(c) for c in rng.integers(0, 256, 3))
        x0, y0, x1, y1 = (int(v) for v in rng.integers(side // 8, side - side // 8, 4))
        thickness = int(rng.choice([-1, 3, 5]))
        match int(rng.integers(0, 4)):
            case 0:
                cv2.circle(picture, (x0, y0), int(rng.integers(side // 10, side // 3)), colour, thickness)
            case 1:
                cv2.rectangle(picture, (x0, y0), (x1, y1), colour, thickness)
            case 2:
                cv2.line(picture, (x0, y0), (x1, y1), colour, max(3, thickness))
            case _:
                points = rng.integers(side // 8, side - side // 8, (3, 2)).astype(np.int32)
                cv2.fillPoly(picture, [points], colour)
    return cv2.cvtColor(picture, cv2.COLOR_BGR2BGRA)


def portrait(seed: int, width: int = 160) -> np.ndarray:
    """A BGRA portrait as tall as a hero's (278 by 436), the picture a hero card or a ban is cut from: small drawings
    two by four, so that every cut of it has as much in it as a painted portrait has."""
    cell = width // 2
    rows = [np.hstack([icon(seed * 10 + row * 2 + column, side=cell) for column in range(2)]) for row in range(4)]
    return np.vstack(rows)[: width * 157 // 100]


def ban(portrait_bgra: np.ndarray, side: float, left: float, top: float, pixels: int) -> np.ndarray:
    """A square cut from a portrait (side and left in shares of its width, top in shares of its height), turned grey,
    darkened and crossed out as broadcasts show a banned hero, at `pixels` a side, BGRA."""
    height, width = portrait_bgra.shape[:2]
    s, x, y = round(side * width), round(left * width), round(top * height)
    cut = cv2.resize(portrait_bgra[y:y + s, x:x + s, :3], (pixels, pixels), interpolation=cv2.INTER_AREA)
    grey = (cv2.cvtColor(cut, cv2.COLOR_BGR2GRAY).astype(np.float32) * 0.8).astype(np.uint8)
    cv2.line(grey, (2, 2), (pixels - 3, pixels - 3), 200, 1, cv2.LINE_AA)
    cv2.line(grey, (pixels - 3, 2), (2, pixels - 3), 200, 1, cv2.LINE_AA)
    return cv2.cvtColor(grey, cv2.COLOR_GRAY2BGRA)


def recolour(bgra: np.ndarray) -> np.ndarray:
    """The same drawing in other colours: hue turned by a third."""
    hsv = cv2.cvtColor(np.ascontiguousarray(bgra[:, :, :3]), cv2.COLOR_BGR2HSV)
    hsv[:, :, 0] = (hsv[:, :, 0].astype(np.int32) + 60) % 180
    out = bgra.copy()
    out[:, :, :3] = cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)
    return out


def screen(width: int, height: int, seed: int) -> np.ndarray:
    """A dark BGR backdrop with soft blobs and lines, like a game panel behind its icons."""
    rng = np.random.default_rng(seed)
    picture = np.full((height, width, 3), 28, np.uint8)
    for _ in range(40):
        colour = tuple(int(c) for c in rng.integers(20, 120, 3))
        centre = (int(rng.integers(0, width)), int(rng.integers(0, height)))
        cv2.circle(picture, centre, int(rng.integers(10, 120)), colour, -1)
    picture = cv2.GaussianBlur(picture, (0, 0), 9)
    for _ in range(20):
        colour = tuple(int(c) for c in rng.integers(60, 200, 3))
        cv2.line(picture, (int(rng.integers(0, width)), int(rng.integers(0, height))),
                 (int(rng.integers(0, width)), int(rng.integers(0, height))), colour, 1)
    return picture


def paste(picture: np.ndarray, bgra: np.ndarray, x: int, y: int, side: int, round_cut: bool) -> None:
    """Draws the icon at (x, y) at this side, cut round as screens show heroes, spells and emblems."""
    small = cv2.resize(bgra, (side, side), interpolation=cv2.INTER_AREA).astype(np.float32)
    alpha = small[:, :, 3:] / 255.0
    if round_cut:
        yy, xx = np.mgrid[0:side, 0:side]
        centre = (side - 1) / 2
        alpha = alpha * (((yy - centre) ** 2 + (xx - centre) ** 2) <= (0.47 * side) ** 2)[:, :, None]
    region = picture[y:y + side, x:x + side].astype(np.float32)
    picture[y:y + side, x:x + side] = (small[:, :, :3] * alpha + region * (1 - alpha)).astype(np.uint8)


def lane_card(picture: np.ndarray, mark: np.ndarray, x: int, y: int, side: int,
              plate: tuple[int, int, int] = (200, 80, 30)) -> None:
    """Draws a lane mark (light on dark, 0 to 1) in white on a plate of one colour, as broadcasts show a player's lane."""
    light = cv2.resize(mark, (side, side), interpolation=cv2.INTER_AREA)[:, :, None]
    picture[y:y + side, x:x + side] = (255 * light + np.array(plate, np.float32) * (1 - light)).astype(np.uint8)


def logo(seed: int, width: int = 90, height: int = 60) -> np.ndarray:
    """A BGRA team logo: a few shapes in one colour on transparency, wider than high."""
    rng = np.random.default_rng(seed)
    picture = np.zeros((height, width, 4), np.uint8)
    colour = tuple(int(c) for c in rng.integers(40, 256, 3)) + (255,)
    for _ in range(4):
        points = np.stack([rng.integers(0, width, 4), rng.integers(0, height, 4)], axis=1).astype(np.int32)
        cv2.fillPoly(picture, [points], colour)
    cv2.circle(picture, (int(rng.integers(10, width - 10)), int(rng.integers(10, height - 10))), height // 5,
               (0, 0, 0, 0), -1)
    return picture
