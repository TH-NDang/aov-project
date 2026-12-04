"""Icon pictures as the matcher compares them: Lab pixels inside a shape, centred per channel."""

from __future__ import annotations

import math

import cv2
import numpy as np

# Colour carries less of an icon's identity than its drawing; a and b still weigh more than lightness because two
# icons of one drawing in two colours are two different things in the game.
CHANNEL_WEIGHTS = np.array([1.0, 1.6, 1.6], np.float32)
# Grey that the transparent pixels of an icon are laid on, close to the dark panels games draw icons on.
BACKDROP = 40.0
# Side, in pixels, an icon is kept at once downloaded: enough for every side the matcher reads at.
STORED_SIDE = 56

# Items are drawn as squares with a frame; spells, emblems (enchantments) and hero heads are cut round on most screens,
# so only the disk in their middle is compared.
SHAPE_OF_KIND = {"item": "square", "spell": "disk", "enchantment": "disk", "hero": "disk"}
# A banned hero is shown grey, often crossed out: as a square cut from its portrait on some screens, compared inside the
# square, as its head on others, compared inside the disk. Grey templates are compared by lightness alone.
GREY = "grey"
GREY_HEAD = "grey head"
GREY_SHAPES = (GREY, GREY_HEAD)
# Width, in pixels, a portrait is kept at once downloaded, its height following.
PORTRAIT_WIDTH = 160
# Where screens cut a banned hero from its portrait varies from hero to hero: from 0.44 of its width to all of it, from
# its top down to a fifth of its height, about the middle (measured on 380 bans of one broadcast). The cuts below cover
# that range closely enough for the fine comparison; COARSE_CUTS are the few the coarse search looks for.
CUT_SIDES = (0.44, 0.50, 0.56, 0.62, 0.68, 0.74, 0.80, 0.86, 0.92, 0.98)
CUT_SHIFTS = (-0.07, 0.0, 0.07)
CUT_TOPS = (0.0, 0.05, 0.10, 0.15, 0.20)
COARSE_CUTS = ((0.50, 0.0, 0.12), (0.62, 0.0, 0.10), (0.74, 0.0, 0.08), (0.86, 0.0, 0.05), (0.98, 0.0, 0.05))
# Side, in pixels, the cuts are kept at: the side of the fine comparison, as there are many of them.
CUT_PIXELS = 28


def shape_mask(side: int, shape: str) -> np.ndarray:
    """Pixels compared: the disk in the middle, or the square inside the frame (items, grey cuts)."""
    yy, xx = np.mgrid[0:side, 0:side]
    centre = (side - 1) / 2
    if shape in ("disk", GREY_HEAD):
        return ((yy - centre) ** 2 + (xx - centre) ** 2) <= (0.40 * side) ** 2
    mask = np.zeros((side, side), bool)
    a, b = int(round(side * 0.1)), int(round(side * 0.9))
    mask[a:b, a:b] = True
    return mask


def decode(data: bytes) -> np.ndarray | None:
    """An icon file as a square BGRA picture of STORED_SIDE, its transparent margin cut off; None if unreadable."""
    picture = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_UNCHANGED)
    if picture is None or picture.size == 0:
        return None
    if picture.ndim == 2:
        picture = cv2.cvtColor(picture, cv2.COLOR_GRAY2BGRA)
    elif picture.shape[2] == 3:
        picture = cv2.cvtColor(picture, cv2.COLOR_BGR2BGRA)
    if picture.dtype != np.uint8:
        picture = (picture / 257).astype(np.uint8)
    alpha = picture[:, :, 3]
    ys, xs = np.where(alpha > 20)
    if len(ys) == 0:
        return None
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    side = max(y1 - y0, x1 - x0)
    cy, cx = (y0 + y1) / 2, (x0 + x1) / 2
    square = np.zeros((side, side, 4), np.uint8)
    top, left = int(round(cy - side / 2)), int(round(cx - side / 2))
    sy0, sx0 = max(0, top), max(0, left)
    sy1, sx1 = min(picture.shape[0], top + side), min(picture.shape[1], left + side)
    square[sy0 - top:sy1 - top, sx0 - left:sx1 - left] = picture[sy0:sy1, sx0:sx1]
    return cv2.resize(square, (STORED_SIDE, STORED_SIDE), interpolation=cv2.INTER_AREA)


def decode_portrait(data: bytes) -> np.ndarray | None:
    """A portrait file as a BGRA picture PORTRAIT_WIDTH wide, its aspect kept; None if unreadable."""
    picture = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_UNCHANGED)
    if picture is None or picture.size == 0 or min(picture.shape[:2]) < 16:
        return None
    if picture.ndim == 2:
        picture = cv2.cvtColor(picture, cv2.COLOR_GRAY2BGRA)
    elif picture.shape[2] == 3:
        picture = cv2.cvtColor(picture, cv2.COLOR_BGR2BGRA)
    if picture.dtype != np.uint8:
        picture = (picture / 257).astype(np.uint8)
    height = max(1, round(picture.shape[0] * PORTRAIT_WIDTH / picture.shape[1]))
    return cv2.resize(picture, (PORTRAIT_WIDTH, height), interpolation=cv2.INTER_AREA)


def portrait_cuts(portrait: np.ndarray) -> list[tuple[np.ndarray, bool, tuple[float, float, float]]]:
    """Squares cut from the upper part of a portrait, as screens show a banned hero, at CUT_PIXELS; each with whether
    the coarse search looks for it and its frame: side, left and top in widths of the portrait."""
    height, width = portrait.shape[:2]
    cuts: dict[tuple[int, int, int], bool] = {}
    coarse = {(round(s * width), round(((1 - s) / 2 + d) * width), round(t * height)) for s, d, t in COARSE_CUTS}
    for s in CUT_SIDES:
        side = round(s * width)
        if side > min(width, height):
            continue
        for d in CUT_SHIFTS:
            left = min(width - side, max(0, round(((1 - s) / 2 + d) * width)))
            for t in CUT_TOPS:
                top = min(height - side, round(t * height))
                cuts[(side, left, top)] = False
    for side, left, top in coarse:
        if side <= min(width, height):
            cuts[(side, min(width - side, max(0, left)), min(height - side, top))] = True
    return [(cv2.resize(portrait[top:top + side, left:left + side], (CUT_PIXELS, CUT_PIXELS),
                        interpolation=cv2.INTER_AREA), flag, (side / width, left / width, top / width))
            for (side, left, top), flag in cuts.items()]


def to_lab(bgr: np.ndarray) -> np.ndarray:
    """BGR pixels (0 to 255) as float32 Lab."""
    return cv2.cvtColor(bgr.astype(np.float32) / 255, cv2.COLOR_BGR2Lab)


def icon_lab(bgra: np.ndarray, side: int) -> np.ndarray:
    small = cv2.resize(bgra, (side, side), interpolation=cv2.INTER_AREA).astype(np.float32)
    alpha = small[:, :, 3:] / 255.0
    return to_lab(small[:, :, :3] * alpha + BACKDROP * (1 - alpha))


def describe(pixels: np.ndarray):
    """Rows of masked Lab pixels (n, p, 3) as unit drawing vectors, mean colours and contrast (root mean square)."""
    mean = pixels.mean(axis=1)
    centred = (pixels - mean[:, None, :]) * CHANNEL_WEIGHTS[:pixels.shape[-1]]
    flat = centred.reshape(len(pixels), -1)
    norm = np.linalg.norm(flat, axis=1)
    unit = flat / np.maximum(norm, 1e-6)[:, None]
    rms = norm / math.sqrt(pixels.shape[1])
    return unit.astype(np.float32), mean.astype(np.float32), rms.astype(np.float32)
