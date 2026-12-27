"""Reads item slots at known places: every window of a slot grid is compared with every item of the catalogue, a
little shifted and resized, and the best item names the slot unless it is too unlike everything (an empty slot)."""

from __future__ import annotations

import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import paths  # noqa: E402,F401  (puts the image reader on the path)

from reader.icons import to_lab  # noqa: E402
from reader.matcher import FINE_SIDE, Matcher, Template, TemplateSet, _Pyramid  # noqa: E402

SHIFTS = (-2, -1, 0, 1, 2)
SCALES = (0.92, 1.0, 1.08)
# Pixels kept around the slots read: more than the search moves and grows a window.
AROUND = 16


class SlotReader:
    def __init__(self, things: list[dict], pictures: dict, kind: str = "item", threads: int = 4):
        templates = []
        for t in things:
            if t["kind"] != kind:
                continue
            for n, url in enumerate(t["icons"]):
                if pictures.get(url) is not None:
                    templates.append(Template(t["kind"], t["id"], pictures[url], coarse=n == 0))
        self.set = TemplateSet(templates, threads)
        self.ids = [t.id for t in self.set.templates]

    def read(self, bgr: np.ndarray, boxes: list[tuple[float, float, float]], top: int = 0) -> list[tuple]:
        """(id, score, margin to the next other item) of each square box (x, y, side); with top, also the best other
        items as (id, score)."""
        if not boxes:
            return []
        # Only the part of the frame around the boxes is needed; from a multiple of 16 its halved copies are the same.
        left = max(0, int(min(b[0] for b in boxes) - AROUND) // 16 * 16)
        up = max(0, int(min(b[1] for b in boxes) - AROUND) // 16 * 16)
        right = int(max(b[0] + b[2] for b in boxes) + 2 * AROUND)
        down = int(max(b[1] + b[2] for b in boxes) + 2 * AROUND)
        pyramid = _Pyramid(to_lab(bgr[up:down, left:right]))
        tries = []
        for x, y, side in boxes:
            x, y = x - left, y - up
            for scale in SCALES:
                s = side * scale
                step = s / 20
                for dy in SHIFTS:
                    for dx in SHIFTS:
                        tries.append((x + dx * step + (side - s) / 2, y + dy * step + (side - s) / 2, s))
        per = len(tries) // len(boxes)
        patches = pyramid.windows(np.array(tries, np.float64))
        scores = np.full((len(tries), len(self.set.templates)), -9.0, np.float32)
        for group in self.set.groups.values():
            scores[:, group.indexes] = group.scores(patches)
        scores = scores.reshape(len(boxes), per, -1).max(1)
        out = []
        for row in scores:
            order = np.argsort(-row)
            best = int(order[0])
            key = self.ids[best]
            rival = next((int(o) for o in order[1:] if self.ids[o] != key), None)
            margin = float(row[best] - row[rival]) if rival is not None else 1.0
            if top:
                others, seen = [], {key}
                for o in order[1:]:
                    if self.ids[o] not in seen:
                        seen.add(self.ids[o])
                        others.append((self.ids[o], float(row[o])))
                        if len(others) == top:
                            break
                out.append((key, float(row[best]), margin, others))
            else:
                out.append((key, float(row[best]), margin))
        return out
