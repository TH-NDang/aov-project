"""Finds catalogue icons anywhere in a picture, at any size, with no layout of any screen written in.

1. Coarse search: every window of every size from MIN_SIDE up is scored against every template (net.CoarseNet), on a
   small copy of the picture where the window is COARSE_SIDE pixels wide. Local bests above COARSE_THRESHOLD are
   candidates.
2. Fine fit: each candidate is shifted and resized a little and compared at FINE_SIDE pixels with its best templates.
3. Check: the fitted window is compared with every template. It is kept when the best thing beats every other thing
   (look-alike drawings aside) by MARGIN and scores at least ACCEPT.

Screens draw a hero that was banned in grey. Every hero is also looked for in a grey copy, which a window may only match
when it is grey itself (mean chroma under GREY_CHROMA); a hero found by its grey copy is told as grey.
"""

from __future__ import annotations

import os
import time
from dataclasses import dataclass, field

import cv2
import numpy as np

from .icons import SHAPE_OF_KIND, describe, icon_lab, shape_mask, to_lab
from .net import COLOUR_WEIGHT, CONTRAST_WEIGHT, CoarseNet, scores

COARSE_SIDE = 10
FINE_SIDE = 28
COARSE_DIMS = 32
COARSE_STRIDE = 2
# The coarse copies are blurred a little, so a window one coarse pixel off its icon still scores near its best and
# windows can be scored at every second pixel only.
COARSE_BLUR = 0.6
SCALE_STEP = 1.15
COARSE_THRESHOLD = 0.55
PEAKS_PER_SCALE = 150
CANDIDATES = 300
GREY_CANDIDATES = 80
TOP_TEMPLATES = 6
# Smallest icon looked for: 18 px, or 1.65% of the long side (a 1440 px video frame shows items at about 28 px).
MIN_SIDE = 18
MIN_SIDE_SHARE = 0.0165
LONGEST_SIDE = 1920
ACCEPT = 0.76
MARGIN = 0.15
SURE = 0.82
SURE_MARGIN = 0.25
LOOKALIKE = 0.9
# Kinds a screen also draws in grey, and how colourful (mean Lab chroma) a window may be to be read as grey: bans of
# a broadcast measure 1 to 2, heroes in colour 13 and up.
GREY_KINDS = frozenset({"hero"})
GREY_CHROMA = 5.0
# Plain grey places of a screen (a white shirt, a black microphone) come closer to a hero in grey than coloured
# places to a hero in colour.
GREY_ACCEPT = 0.8
SHAPES = ("square", "disk")
# Icons of one kind stand side by side: a find over a quarter inside a better one of its kind, or inside one 1.25 times
# its size, matched part of that icon.
SAME_KIND_OVERLAP = 0.25
NESTED = 1.25
FIT_SCALES = (0.94, 1.0, 1.06)
FIT_CHUNK = 16
# Windows resampled in one call; OpenCV wants fewer than 32767 rows.
REMAP_CHUNK = 1024


@dataclass(frozen=True)
class Template:
    """One picture of one thing of the catalogue. Skins are pictures of their hero and stay out of the coarse search."""

    kind: str
    id: str
    picture: np.ndarray
    coarse: bool = True
    grey: bool = False


def greyed(picture: np.ndarray) -> np.ndarray:
    """A BGRA picture in grey, its transparency kept."""
    grey = cv2.cvtColor(picture[:, :, :3], cv2.COLOR_BGR2GRAY)
    out = picture.copy()
    out[:, :, :3] = grey[:, :, None]
    return out


@dataclass
class Found:
    kind: str
    id: str
    box: tuple[float, float, float, float]
    score: float
    margin: float
    sure: bool
    # (kind, id) of the other things the window could be, closest first.
    alternatives: list[tuple[str, str]] = field(default_factory=list)
    # Drawn in grey, as a screen draws a banned hero.
    grey: bool = False


class _Group:
    def __init__(self, shape: str, indexes: np.ndarray, templates: list[Template]):
        self.shape = shape
        self.indexes = indexes
        self.fine_mask = shape_mask(FINE_SIDE, shape)
        labs = np.stack([icon_lab(templates[i].picture, FINE_SIDE)[self.fine_mask] for i in indexes])
        self.unit, self.mean, self.rms = describe(labs)


class TemplateSet:
    def __init__(self, templates: list[Template], threads: int | None = None):
        if not templates:
            raise ValueError("No templates to look for.")
        threads = threads or max(1, min(4, os.cpu_count() or 1))
        templates = list(templates) + [Template(t.kind, t.id, greyed(t.picture), t.coarse, grey=True)
                                       for t in templates if t.kind in GREY_KINDS and not t.grey]
        self.templates = templates
        self.grey = np.array([t.grey for t in templates])
        self.keys = np.array([f"{t.kind}:{t.id}" for t in templates])
        shapes = np.array([SHAPE_OF_KIND[t.kind] for t in templates])
        self.groups: dict[str, _Group] = {}
        # Coarse nets by drawing: the templates in colour, and apart the grey copies, which look only at grey windows
        # and get candidates of their own, so grey places of a screen never crowd out the icons in colour.
        self.nets: dict[bool, list[tuple[np.ndarray, CoarseNet]]] = {False: [], True: []}
        for shape in SHAPES:
            indexes = np.flatnonzero(shapes == shape)
            if len(indexes) == 0:
                continue
            group = _Group(shape, indexes, templates)
            self.groups[shape] = group
            mask = shape_mask(COARSE_SIDE, shape)
            for grey in (False, True):
                coarse = np.array([i for i in indexes if templates[i].coarse and templates[i].grey == grey])
                if len(coarse) == 0:
                    continue
                labs = np.stack([_soften(icon_lab(templates[i].picture, COARSE_SIDE))[mask] for i in coarse])
                unit, mean, rms = describe(labs)
                net = CoarseNet(mask, unit, mean, rms, COARSE_DIMS, threads, COARSE_STRIDE)
                self.nets[grey].append((coarse, net))
        self.lookalikes = self._lookalikes()

    def _lookalikes(self) -> list[set[str]]:
        """For every template, the other things whose pictures look the same (variants of one spell, for example)."""
        alike: list[set[str]] = [set() for _ in self.templates]
        for group in self.groups.values():
            s = scores(group.unit, group.mean, group.rms, group.unit, group.mean, group.rms)
            for row, i in enumerate(group.indexes):
                for col in np.flatnonzero(s[row] >= LOOKALIKE):
                    j = group.indexes[col]
                    if self.keys[j] != self.keys[i]:
                        alike[i].add(self.keys[j])
        return alike


def _soften(lab: np.ndarray) -> np.ndarray:
    return cv2.GaussianBlur(lab, (0, 0), COARSE_BLUR, borderType=cv2.BORDER_REPLICATE)


def _grey_windows(small: np.ndarray, shape: tuple[int, int]) -> np.ndarray:
    """Which windows of the half grid (top-left corners, as a coarse net scores them) are grey."""
    chroma = cv2.blur(np.hypot(small[:, :, 1], small[:, :, 2]), (COARSE_SIDE, COARSE_SIDE),
                      anchor=(0, 0), borderType=cv2.BORDER_REPLICATE)
    return chroma[::COARSE_STRIDE, ::COARSE_STRIDE][:shape[0], :shape[1]] <= GREY_CHROMA


def _distinct(found: list, limit: int) -> list:
    """The best candidates, near copies of one window (at the next size or a pixel away) taken as one."""
    if not found:
        return []
    found = sorted(found, key=lambda c: -c[0])
    boxes = np.array([c[1] for c in found], np.float64)
    alive = np.ones(len(found), bool)
    kept = []
    for i in range(len(found)):
        if not alive[i]:
            continue
        kept.append(found[i])
        if len(kept) == limit:
            break
        alive[i + 1:] &= _ious(boxes[i], boxes[i + 1:]) < 0.5
    return kept


def _ious(box, boxes: np.ndarray) -> np.ndarray:
    ox = np.maximum(0, np.minimum(box[0] + box[2], boxes[:, 0] + boxes[:, 2]) - np.maximum(box[0], boxes[:, 0]))
    oy = np.maximum(0, np.minimum(box[1] + box[3], boxes[:, 1] + boxes[:, 3]) - np.maximum(box[1], boxes[:, 1]))
    inter = ox * oy
    return inter / (box[2] * box[3] + boxes[:, 2] * boxes[:, 3] - inter)


def _iou(a, b) -> float:
    ox = max(0.0, min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0]))
    oy = max(0.0, min(a[1] + a[3], b[1] + b[3]) - max(a[1], b[1]))
    inter = ox * oy
    return inter / (a[2] * a[3] + b[2] * b[3] - inter)


def _inside(small, big) -> float:
    ox = max(0.0, min(small[0] + small[2], big[0] + big[2]) - max(small[0], big[0]))
    oy = max(0.0, min(small[1] + small[3], big[1] + big[3]) - max(small[1], big[1]))
    return ox * oy / (small[2] * small[3])


class Matcher:
    def __init__(self, templates: TemplateSet):
        self.t = templates

    def read(self, bgr: np.ndarray, timings: dict | None = None) -> list[Found]:
        timings = timings if timings is not None else {}
        started = time.perf_counter()
        height, width = bgr.shape[:2]
        factor = min(1.0, LONGEST_SIDE / max(height, width))
        if factor < 1.0:
            bgr = cv2.resize(bgr, (round(width * factor), round(height * factor)), interpolation=cv2.INTER_AREA)
        lab = to_lab(bgr)
        candidates = self._coarse(lab)
        timings["coarse"] = time.perf_counter() - started
        pyramid = _Pyramid(lab)
        fitted = self._fit(pyramid, candidates)
        timings["fit"] = time.perf_counter() - started - timings["coarse"]
        found = self._check(pyramid, fitted)
        timings["check"] = time.perf_counter() - started - timings["coarse"] - timings["fit"]
        if factor < 1.0:
            for f in found:
                f.box = tuple(v / factor for v in f.box)
        return found

    # 1. coarse search ------------------------------------------------------------------------------------------------
    def _coarse(self, lab: np.ndarray):
        height, width = lab.shape[:2]
        side = max(MIN_SIDE, MIN_SIDE_SHARE * max(height, width))
        largest = 0.95 * min(height, width)
        found: dict[bool, list] = {False: [], True: []}
        while side <= largest:
            f = COARSE_SIDE / side
            small = cv2.resize(lab, (max(COARSE_SIDE + 2, round(width * f)), max(COARSE_SIDE + 2, round(height * f))),
                               interpolation=cv2.INTER_AREA)
            small = _soften(small)
            x = np.ascontiguousarray(small.transpose(2, 0, 1)[None])
            for grey, nets in self.t.nets.items():
                if not nets:
                    continue
                best = None
                for _, net in nets:
                    b = net.run(x)
                    best = b if best is None else np.maximum(best, b)
                peaks = (best >= cv2.dilate(best, np.ones((3, 3), np.uint8))) & (best > COARSE_THRESHOLD)
                if grey:
                    peaks &= _grey_windows(small, best.shape)
                ys, xs = np.nonzero(peaks)
                if len(ys) > PEAKS_PER_SCALE:
                    keep = np.argsort(-best[ys, xs])[:PEAKS_PER_SCALE]
                    ys, xs = ys[keep], xs[keep]
                if len(ys):
                    found[grey] += self._peaks(nets, small, ys, xs, f, side)
            side *= SCALE_STEP
        return _distinct(found[False], CANDIDATES) + _distinct(found[True], GREY_CANDIDATES)

    def _peaks(self, nets, small, ys, xs, f, side):
        """Looks at the full grid around each peak of the half grid; returns (score, box, template indexes)."""
        dy = np.array([-1, -1, -1, 0, 0, 0, 1, 1, 1])
        dx = np.array([-1, 0, 1, -1, 0, 1, -1, 0, 1])
        n = np.arange(len(ys))
        last_y, last_x = small.shape[0] - COARSE_SIDE, small.shape[1] - COARSE_SIDE
        py = np.clip(COARSE_STRIDE * ys[:, None] + dy[None, :], 0, last_y)
        px = np.clip(COARSE_STRIDE * xs[:, None] + dx[None, :], 0, last_x)
        values, indexes = [], []
        spot_score = np.full(len(ys), -9.0, np.float32)
        spot = np.zeros(len(ys), np.int64)
        for coarse, net in nets:
            s = net.score_windows(small, py.ravel(), px.ravel()).reshape(len(ys), len(dy), -1)
            per_spot = s.max(2)
            here = per_spot.argmax(1)
            at_spot = s[n, here]
            k = min(TOP_TEMPLATES, at_spot.shape[1])
            top = np.argpartition(-at_spot, k - 1, axis=1)[:, :k]
            values.append(np.take_along_axis(at_spot, top, axis=1))
            indexes.append(coarse[top])
            better = per_spot[n, here] > spot_score
            spot_score = np.where(better, per_spot[n, here], spot_score)
            spot = np.where(better, here, spot)
        values = np.hstack(values)
        indexes = np.hstack(indexes)
        order = np.argsort(-values, axis=1)[:, :TOP_TEMPLATES]
        top_y, top_x = py[n, spot], px[n, spot]
        return [(float(spot_score[i]), (top_x[i] / f, top_y[i] / f, side, side),
                 [int(indexes[i, o]) for o in order[i]]) for i in range(len(ys))]

    # 2. fine fit -----------------------------------------------------------------------------------------------------
    def _fit(self, pyramid: "_Pyramid", candidates):
        """Moves and resizes every candidate a little; returns (score, box) of the best fit of each one."""
        if not candidates:
            return []
        height, width = pyramid.levels[0].shape[:2]
        boxes = []
        for _, (x, y, side, _), _ in candidates:
            for scale in FIT_SCALES:
                s = side * scale
                step = s / 20
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        boxes.append((x + dx * step + (side - s) / 2, y + dy * step + (side - s) / 2, s))
        boxes = np.array(boxes, np.float64)
        inside = ((boxes[:, 0] >= -1) & (boxes[:, 1] >= -1) & (boxes[:, 0] + boxes[:, 2] <= width + 1)
                  & (boxes[:, 1] + boxes[:, 2] <= height + 1))
        patches = pyramid.windows(boxes)
        n, tries = len(candidates), len(boxes) // len(candidates)
        patches = patches.reshape(n, tries, FINE_SIDE, FINE_SIDE, 3)
        inside = inside.reshape(n, tries, 1)
        # Each candidate's own best templates per shape, as columns of that shape's group; -1 pads the rows.
        columns = {}
        for shape, group in self.t.groups.items():
            c = np.full((n, TOP_TEMPLATES), -1, np.int64)
            for row, (_, _, indexes) in enumerate(candidates):
                wanted = [i for i in indexes if SHAPE_OF_KIND[self.t.templates[i].kind] == shape]
                c[row, :len(wanted)] = np.searchsorted(group.indexes, wanted)
            if (c >= 0).any():
                columns[shape] = c
        best = np.full(n, -9.0, np.float32)
        best_try = np.zeros(n, np.int64)
        # Small chunks keep the arrays in the cache.
        for start in range(0, n, FIT_CHUNK):
            rows = slice(start, start + FIT_CHUNK)
            for shape, c in columns.items():
                group = self.t.groups[shape]
                s = _fit_scores(group, patches[rows], c[rows])
                s = np.where((c[rows] >= 0)[:, None, :] & inside[rows], s, -9.0).max(2)
                here = s.argmax(1)
                value = s[np.arange(len(here)), here]
                better = value > best[rows]
                best[rows] = np.where(better, value, best[rows])
                best_try[rows] = np.where(better, here, best_try[rows])
        fitted = []
        for i in np.flatnonzero(best > -9.0):
            x, y, side = (float(v) for v in boxes[i * tries + best_try[i]])
            fitted.append((float(best[i]), (x, y, side, side)))
        return fitted

    # 3. check --------------------------------------------------------------------------------------------------------
    def _check(self, pyramid: "_Pyramid", fitted) -> list[Found]:
        if not fitted:
            return []
        patches = pyramid.windows(np.array([box[:3] for _, box in fitted], np.float64))
        everything = np.full((len(fitted), len(self.t.templates)), -9.0, np.float32)
        for group in self.t.groups.values():
            pixels = patches[:, group.fine_mask, :]
            unit, mean, rms = describe(pixels)
            s = scores(unit, mean, rms, group.unit, group.mean, group.rms)
            colourful = np.hypot(pixels[:, :, 1], pixels[:, :, 2]).mean(1) > GREY_CHROMA
            s[colourful[:, None] & self.t.grey[group.indexes][None, :]] = -9.0
            everything[:, group.indexes] = s
        found = []
        for row, (_, box) in enumerate(fitted):
            s = everything[row]
            order = np.argsort(-s)
            best = order[0]
            key = self.t.keys[best]
            alike = self.t.lookalikes[best]
            rival = next((o for o in order[1:] if self.t.keys[o] != key and self.t.keys[o] not in alike), None)
            margin = float(s[best] - s[rival]) if rival is not None else 1.0
            score = float(s[best])
            grey = bool(self.t.grey[best])
            if score < (GREY_ACCEPT if grey else ACCEPT) or margin < MARGIN:
                continue
            alternatives = []
            for o in order[1:40]:
                k = self.t.keys[o]
                if k == key or k in alternatives:
                    continue
                if k in alike or s[o] >= score - 0.04:
                    alternatives.append(k)
                if len(alternatives) == 4:
                    break
            template = self.t.templates[best]
            found.append(Found(template.kind, template.id, box, score, margin,
                               score >= SURE and margin >= SURE_MARGIN,
                               [tuple(a.split(":", 1)) for a in alternatives], grey))
        # A smaller find inside a larger one of its kind is dropped whatever it scored.
        found = [f for f in found if not any(
            o is not f and o.kind == f.kind and o.box[2] >= NESTED * f.box[2] and _inside(f.box, o.box) > 0.8
            for o in found)]
        found.sort(key=lambda f: -f.score)
        kept: list[Found] = []
        for f in found:
            if any(_iou(f.box, k.box) > 0.4 or _inside(f.box, k.box) > (SAME_KIND_OVERLAP if k.kind == f.kind else 0.8)
                   for k in kept):
                continue
            kept.append(f)
        return kept


def _fit_scores(group: _Group, patches: np.ndarray, columns: np.ndarray) -> np.ndarray:
    """Scores (candidates, tries, templates) of each candidate's windows against its own templates of one group."""
    n, tries = patches.shape[:2]
    unit, mean, rms = describe(patches.reshape(n * tries, FINE_SIDE * FINE_SIDE, 3)[:, group.fine_mask.ravel()])
    safe = np.maximum(columns, 0)
    drawing = np.matmul(unit.reshape(n, tries, -1), group.unit[safe].transpose(0, 2, 1))
    colour = ((mean.reshape(n, tries, 1, 3) - group.mean[safe][:, None]) ** 2).sum(3)
    contrast = np.log(np.maximum(rms, 1e-3)).reshape(n, tries, 1) - np.log(np.maximum(group.rms[safe], 1e-3))[:, None]
    return drawing - COLOUR_WEIGHT * colour - CONTRAST_WEIGHT * contrast ** 2


class _Pyramid:
    """The picture halved again and again, so a large window is read from a copy where it is under twice FINE_SIDE."""

    def __init__(self, lab: np.ndarray):
        self.levels = [lab]
        while min(self.levels[-1].shape[:2]) > 2 * FINE_SIDE:
            self.levels.append(cv2.pyrDown(self.levels[-1]))

    def windows(self, boxes: np.ndarray) -> np.ndarray:
        """Square windows (x, y, side rows) resampled to FINE_SIDE, as (n, FINE_SIDE, FINE_SIDE, 3)."""
        out = np.empty((len(boxes), FINE_SIDE, FINE_SIDE, 3), np.float32)
        levels = np.zeros(len(boxes), np.int64)
        for k in range(1, len(self.levels)):
            levels[boxes[:, 2] / 2 ** k >= FINE_SIDE] = k
        grid = np.arange(FINE_SIDE, dtype=np.float32)
        for level in np.unique(levels):
            rows = np.flatnonzero(levels == level)
            k = float(2 ** int(level))
            for chunk in np.array_split(rows, -(-len(rows) // REMAP_CHUNK)):
                b = boxes[chunk].astype(np.float32)
                step = b[:, 2] / k / FINE_SIDE
                map_x = (b[:, 0, None] / k + grid[None, :] * step[:, None])[:, None, :]
                map_y = (b[:, 1, None] / k + grid[None, :] * step[:, None])[:, :, None]
                map_x = np.broadcast_to(map_x, (len(chunk), FINE_SIDE, FINE_SIDE)).reshape(-1, FINE_SIDE)
                map_y = np.broadcast_to(map_y, (len(chunk), FINE_SIDE, FINE_SIDE)).reshape(-1, FINE_SIDE)
                sampled = cv2.remap(self.levels[level], np.ascontiguousarray(map_x), np.ascontiguousarray(map_y),
                                    cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
                out[chunk] = sampled.reshape(len(chunk), FINE_SIDE, FINE_SIDE, 3)
        return out
