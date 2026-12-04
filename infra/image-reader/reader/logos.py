"""Team logos found in a picture, at any size.

Screens draw a logo on a plate of any colour, often in white or black instead of its own colours, so a logo is compared
by its light and dark alone: by its outline, and by its own drawing laid on grey; a logo drawn with light and dark
turned around counts too. Only the few logos of a game's teams are looked for, each over a pyramid of the
picture where the logo is LOGO_SIDE pixels high.
"""

from __future__ import annotations

from dataclasses import dataclass

import cv2
import numpy as np

# Longest side, in pixels, a logo is kept at once downloaded, and the height it is compared at.
STORED_SIDE = 128
LOGO_SIDE = 20
SCALE_STEP = 1.2
# Logos looked for: from 20 px, or 3% of the picture's height, up to 40% of it.
MIN_SIDE = 20
MIN_SIDE_SHARE = 0.03
MAX_SIDE_SHARE = 0.4
ACCEPT = 0.8
# A logo or a window whose light varies less than this (on 0 to 1) is too plain to compare.
MIN_CONTRAST = 0.08


def decode_logo(data: bytes) -> np.ndarray | None:
    """A logo file as a BGRA picture, its transparent margin cut off, its longest side STORED_SIDE at most."""
    picture = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_UNCHANGED)
    if picture is None or picture.size == 0:
        return None
    if picture.ndim == 2:
        picture = cv2.cvtColor(picture, cv2.COLOR_GRAY2BGRA)
    elif picture.shape[2] == 3:
        picture = cv2.cvtColor(picture, cv2.COLOR_BGR2BGRA)
    if picture.dtype != np.uint8:
        picture = (picture / 257).astype(np.uint8)
    ys, xs = np.where(picture[:, :, 3] > 20)
    if len(ys) == 0:
        return None
    picture = picture[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    scale = min(1.0, STORED_SIDE / max(picture.shape[:2]))
    if scale < 1:
        picture = cv2.resize(picture, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    return picture


@dataclass
class LogoFind:
    id: str
    box: tuple[float, float, float, float]
    score: float


class _Logo:
    """A logo as the drawings it is compared by, over its whole box: its outline (opaque against transparent), for a
    screen that draws it in one colour on a plate, and its own light and dark laid on grey."""

    def __init__(self, id_: str, picture: np.ndarray):
        self.id = id_
        height, width = picture.shape[:2]
        self.size = (max(1, round(width * LOGO_SIDE / height)), LOGO_SIDE)
        small = cv2.resize(picture, self.size, interpolation=cv2.INTER_AREA).astype(np.float32) / 255
        alpha = small[:, :, 3]
        light = cv2.cvtColor(small[:, :, :3], cv2.COLOR_BGR2GRAY) * alpha + 0.5 * (1 - alpha)
        self.drawings = [d for d in (_unit(alpha), _unit(light)) if d is not None]


def _unit(drawing: np.ndarray) -> np.ndarray | None:
    """The drawing centred and of length one, or None when it is too plain to tell from a shape of the screen."""
    centred = drawing - drawing.mean()
    norm = float(np.linalg.norm(centred))
    if norm / np.sqrt(drawing.size) < MIN_CONTRAST:
        return None
    return centred / norm


class LogoFinder:
    def __init__(self, logos: list[tuple[str, np.ndarray]]):
        self.logos = [logo for logo in (_Logo(i, p) for i, p in logos) if logo.drawings]

    def find(self, bgr: np.ndarray) -> list[LogoFind]:
        """Every place a logo shows, the best logo for a place; near copies at the next size taken as one."""
        if not self.logos:
            return []
        light = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
        height, width = light.shape
        side = max(MIN_SIDE, MIN_SIDE_SHARE * height)
        found = []
        while side <= MAX_SIDE_SHARE * height:
            f = LOGO_SIDE / side
            small = cv2.resize(light, (max(1, round(width * f)), max(1, round(height * f))),
                               interpolation=cv2.INTER_AREA if f < 1 else cv2.INTER_LINEAR)
            scale = small.shape[1] / width
            stats: dict[tuple[int, int], tuple[np.ndarray, np.ndarray]] = {}
            for logo in self.logos:
                found += self._scale(small, scale, logo, stats)
            side *= SCALE_STEP
        found.sort(key=lambda m: -m.score)
        kept: list[LogoFind] = []
        for logo in found:
            if all(_overlap(logo.box, k.box) < 0.3 for k in kept):
                kept.append(logo)
        return kept

    @staticmethod
    def _scale(small: np.ndarray, scale: float, logo: _Logo, stats: dict) -> list[LogoFind]:
        tw, th = logo.size
        rows, cols = small.shape[0] - th + 1, small.shape[1] - tw + 1
        if rows <= 0 or cols <= 0:
            return []
        corner = dict(anchor=(0, 0), borderType=cv2.BORDER_REPLICATE)
        if logo.size not in stats:
            count = tw * th
            sums = cv2.boxFilter(small, -1, logo.size, normalize=False, **corner)[:rows, :cols]
            squares = cv2.boxFilter(small * small, -1, logo.size, normalize=False, **corner)[:rows, :cols]
            spread = np.maximum(squares - sums * sums / count, 0)
            stats[logo.size] = (np.sqrt(np.maximum(spread, 1e-9)), spread < (MIN_CONTRAST ** 2) * count)
        norm, plain = stats[logo.size]
        # Light and dark turned around count too: a logo drawn in white where its picture is dark.
        score = np.max([np.abs(cv2.filter2D(small, -1, d, **corner)[:rows, :cols]) for d in logo.drawings], axis=0)
        score /= norm
        score[plain] = 0
        ys, xs = np.nonzero((score >= ACCEPT) & (score >= cv2.dilate(score, np.ones((3, 3)))))
        return [LogoFind(logo.id, (x / scale, y / scale, tw / scale, th / scale), float(score[y, x]))
                for y, x in zip(ys, xs)]


def _overlap(a, b) -> float:
    ox = max(0.0, min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0]))
    oy = max(0.0, min(a[1] + a[3], b[1] + b[3]) - max(a[1], b[1]))
    return ox * oy / min(a[2] * a[3], b[2] * b[3])
