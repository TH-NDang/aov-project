"""Reads item slots at known places: every window of a slot grid is compared with every item of the catalogue, a
little shifted and resized, and the best item names the slot unless it is too unlike everything (an empty slot)."""

from __future__ import annotations

import os
import sys

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import grid  # noqa: E402
import paths  # noqa: E402,F401  (puts the image reader on the path)

from reader.icons import GREY, decode, to_lab  # noqa: E402
from reader.net import scores as compare  # noqa: E402
from reader.matcher import FINE_SIDE, Matcher, Template, TemplateSet, _Pyramid, greyed  # noqa: E402

SHIFTS = (-2, -1, 0, 1, 2)
SCALES = (0.92, 1.0, 1.08)
# A broadcast shows the icons at some 27 pixels and compressed, much softer than the catalogue's own: the icons are
# softened alike before they are compared. In pixels of the fine comparison.
SOFTNESS = 1.2

# Icons that differ by less than this are look-alikes.
UNLIKE = 0.3
LOOKS = os.path.join(paths.DATA, "items", "known")


def softened(picture: np.ndarray) -> np.ndarray:
    return cv2.GaussianBlur(picture, (0, 0), SOFTNESS * picture.shape[0] / FINE_SIDE, borderType=cv2.BORDER_REPLICATE)


def looks(thing: str) -> list[np.ndarray]:
    """How a thing looked on broadcasts: averages of slots named for sure, kept beside the catalogue. They know the
    icons the game has drawn anew and the darker colours of its panel."""
    folder = os.path.join(LOOKS, thing)
    names = sorted(n for n in os.listdir(folder) if n.lower().endswith(".png")) if os.path.isdir(folder) else []
    pictures = []
    for name in names:
        with open(os.path.join(folder, name), "rb") as handle:
            picture = decode(handle.read())
        if picture is not None:
            pictures.append(picture)
    return pictures


class SlotReader:
    def __init__(self, things: list[dict], pictures: dict, kind: str = "item", threads: int = 4):
        templates = []
        for t in things:
            if t["kind"] != kind:
                continue
            for n, url in enumerate(t["icons"]):
                if pictures.get(url) is not None:
                    templates.append(Template(t["kind"], t["id"], softened(pictures[url]), coarse=n == 0))
            templates += [Template(t["kind"], t["id"], look, coarse=False) for look in looks(t["id"])]
        # A fallen hero's row is shown grey: the same pictures again, compared by lightness with grey windows only.
        templates += [Template(t.kind, t.id, greyed(t.picture), coarse=False, shape=GREY) for t in templates]
        self.set = TemplateSet(templates, threads)
        self.ids = np.array([t.id for t in self.set.templates])
        # How much of a margin two icons allow: the nearer they look, the less a slot can lean to either.
        self.room = np.ones((len(self.ids), len(self.ids)), np.float32)
        for g in self.set.groups.values():
            alike = compare(g.unit, g.mean, g.rms, g.unit, g.mean, g.rms, g.colour_weight, g.contrast_weight)
            self.room[np.ix_(g.indexes, g.indexes)] = np.clip((1 - alike) / UNLIKE, 0.05, 1)

    def _margins(self, row: np.ndarray, best: int) -> np.ndarray:
        """How far the best item leads each template, the lead over a look-alike counted by the room it has; its own
        pictures lead by nothing that counts."""
        lead = (row[best] - row) / self.room[best]
        lead[self.ids == self.ids[best]] = np.inf
        return lead

    def _fits(self, bgr: np.ndarray, boxes: list[tuple[float, float, float]], reach: float = 1.0) -> list[tuple]:
        """Of each box, the window some template fits best, as (x, y, side), and the scores of every template there:
        the others are compared in that very window, as an item a little aside is no rival. reach widens or narrows
        the search around the box."""
        left, up, right, down = grid.around(boxes)
        pyramid = _Pyramid(to_lab(bgr[up:down, left:right]))
        tries = []
        for x, y, side in boxes:
            for scale in SCALES:
                s = side * (1 + (scale - 1) * reach)
                step = s / 20 * reach
                for dy in SHIFTS:
                    for dx in SHIFTS:
                        tries.append((x - left + dx * step + (side - s) / 2, y - up + dy * step + (side - s) / 2, s))
        windows = np.array(tries, np.float64)
        patches = pyramid.windows(windows)
        scores = np.full((len(tries), len(self.ids)), -9.0, np.float32)
        for group in self.set.groups.values():
            scores[:, group.indexes] = group.scores(patches)
        per = len(tries) // len(boxes)
        best = scores.max(1).reshape(-1, per).argmax(1) + per * np.arange(len(boxes))
        return [((x + left, y + up, side), scores[k]) for k, (x, y, side) in zip(best, windows[best])]

    def _named(self, row: np.ndarray) -> tuple[str, float, float, np.ndarray]:
        best = int(row.argmax())
        lead = self._margins(row, best)
        return str(self.ids[best]), float(row[best]), min(float(lead.min()), 1.0), lead

    def placed(self, bgr: np.ndarray, boxes: list[tuple[float, float, float]], reach: float = 1.0) -> list[tuple]:
        """(id, score, margin, x, y, side) of each box: what read() gives and the window the item fits best in."""
        return [(*self._named(row)[:3], *window) for window, row in self._fits(bgr, boxes, reach)]

    def read(self, bgr: np.ndarray, boxes: list[tuple[float, float, float]], top: int = 0) -> list[tuple]:
        """(id, score, margin to the next other item) of each square box (x, y, side); with top, also the other
        items nearest to it as (id, score)."""
        out = []
        for _, row in self._fits(bgr, boxes) if boxes else []:
            key, score, margin, lead = self._named(row)
            if not top:
                out.append((key, score, margin))
                continue
            others: dict[str, float] = {}
            for o in np.argsort(lead):
                if len(others) == top or not np.isfinite(lead[o]):
                    break
                others.setdefault(str(self.ids[o]), float(row[o]))
            out.append((key, score, margin, list(others.items())))
        return out
