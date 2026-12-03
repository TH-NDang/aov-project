"""Shared set-up of the image-reader tests: drawn screens with drawn icons placed on them, and icons served from memory."""

from __future__ import annotations

import base64

import cv2
import numpy as np

from reader import samples
from reader.icons import SHAPE_OF_KIND
from reader.matcher import Template

KINDS = ("item", "hero", "spell", "enchantment")


def drawn_templates(count: int = 120) -> list[Template]:
    """Icons of every kind, one drawing each."""
    return [Template(KINDS[n % len(KINDS)], f"{KINDS[n % len(KINDS)]}-{n}", samples.icon(n)) for n in range(count)]


def drawn_screen(templates: list[Template], seed: int, count: int = 20, width: int = 1280, height: int = 720,
                 sides: tuple[int, int] = (26, 90)):
    """A screen with `count` of the templates drawn on it at `sides` pixels (26 to 90), apart from each other.

    Returns the BGR picture and the (id, (x, y, side, side)) of every icon placed."""
    rng = np.random.default_rng(seed)
    picture = samples.screen(width, height, seed)
    taken = np.zeros((height, width), bool)
    placed = []
    for index in rng.choice(len(templates), count, replace=False):
        template = templates[index]
        side = int(rng.integers(*sides))
        for _ in range(60):
            x, y = int(rng.integers(0, width - side)), int(rng.integers(0, height - side))
            if not taken[max(0, y - 4):y + side + 4, max(0, x - 4):x + side + 4].any():
                break
        else:
            continue
        taken[y:y + side, x:x + side] = True
        samples.paste(picture, template.picture, x, y, side, SHAPE_OF_KIND[template.kind] == "disk")
        placed.append((template.id, (x, y, side, side)))
    return picture, placed


def overlap(a, b) -> float:
    ox = max(0.0, min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0]))
    oy = max(0.0, min(a[1] + a[3], b[1] + b[3]) - max(a[1], b[1]))
    inter = ox * oy
    return inter / (a[2] * a[3] + b[2] * b[3] - inter)


def png(picture: np.ndarray) -> bytes:
    ok, data = cv2.imencode(".png", picture)
    assert ok
    return data.tobytes()


def base64_png(picture: np.ndarray) -> str:
    return base64.b64encode(png(picture)).decode()


class MemoryIcons:
    """Serves icons by address from memory in place of the network, and counts the reads."""

    def __init__(self, icons: dict[str, bytes]):
        self.icons = icons
        self.reads: list[str] = []

    def __call__(self, url: str) -> bytes:
        self.reads.append(url)
        if url not in self.icons:
            raise OSError(f"no icon at {url}")
        return self.icons[url]
