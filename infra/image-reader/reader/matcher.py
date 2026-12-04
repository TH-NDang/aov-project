"""Finds catalogue icons anywhere in a picture, at any size, with no layout of any screen written in.

1. Coarse search: every window of every size from MIN_SIDE up is scored against every template (net.CoarseNet), on a
   small copy of the picture where the window is COARSE_SIDE pixels wide. Local bests above COARSE_THRESHOLD are
   candidates.
2. Other frames: a grey candidate (below) tries every cut of its portrait, each in the window where that cut would lie.
3. Fine fit: each candidate is shifted and resized a little and compared at FINE_SIDE pixels with its best templates.
4. Check: the fitted window is compared with every template. It is kept when the best thing beats every other thing
   (look-alike drawings aside) by MARGIN and scores at least ACCEPT.

Screens draw a banned hero in grey: some as a square cut from its portrait, others as its head. Grey templates (the cuts
of each portrait, compared by lightness alone, and a grey copy of every hero icon) match only where the picture itself is
grey; they have candidates of their own, so they never crowd colour icons out. A hero found by them is told as grey.
"""

from __future__ import annotations

import os
import time
from dataclasses import dataclass, field, replace

import cv2
import numpy as np

from .icons import GREY, GREY_HEAD, GREY_SHAPES, SHAPE_OF_KIND, describe, icon_lab, shape_mask, to_lab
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
SHAPES = ("square", "disk", GREY, GREY_HEAD)
# Kinds a screen also draws in grey.
GREY_KINDS = frozenset({"hero"})
# A pixel is grey when its colour (a and b of Lab) is nearer to none than this, and a window is grey when this share of
# its pixels is: the bans of a broadcast are grey to 93% or more, a red cross or a coloured edge included, while no
# window of a hero card was over 76%.
GREY_PIXEL = 6.0
GREY_SHARE = 0.8
# Grey drawings are told apart by lightness alone, so a grey find must score a little higher than a colour one; plain
# grey places of a screen (a white shirt, a black microphone) come closer to a grey head than to a cut of a portrait.
GREY_ACCEPT = 0.79
GREY_HEAD_ACCEPT = 0.8
# A ban is often darkened and crossed out: its lightness and contrast stray from the portrait more than an icon's do.
GREY_COLOUR_WEIGHT = COLOUR_WEIGHT / 3
GREY_CONTRAST_WEIGHT = CONTRAST_WEIGHT / 4
# Candidates of the grey templates, cuts and heads apart: a screen shows a few dozen grey heroes at most (bans, earlier
# games).
GREY_CANDIDATES = 150
GREY_HEAD_CANDIDATES = 80
# Icons of one kind stand side by side: a find over a quarter inside a better one of its kind, or inside one 1.25 times
# its size, matched part of that icon.
SAME_KIND_OVERLAP = 0.25
NESTED = 1.25
# Templates scored against each other at once when look-alikes are sought, to keep the table small.
LOOKALIKE_CHUNK = 128
_NO_PICTURE = np.zeros((1, 1, 4), np.uint8)
# A cut of a portrait that fits a grey candidate's window worse than the candidate by more than this is not tried.
REFRAME_SLACK = 0.3
# Other cuts are looked for in windows this share of the candidate's side or larger: the coarse search finds a part
# of a ban more often than a window around it, and a small window of a busy screen matches some cut by chance.
REFRAME_SMALLEST = 0.85
# Windows of other cuts scored at once.
REFRAME_CHUNK = 2048
FIT_SCALES = (0.94, 1.0, 1.06)
FIT_CHUNK = 16
# Windows checked at once: each brings a row of scores against every template.
CHECK_CHUNK = 128
# Windows resampled in one call; OpenCV wants fewer than 32767 rows.
REMAP_CHUNK = 1024


@dataclass(frozen=True)
class Template:
    """One picture of one thing of the catalogue. Skins are pictures of their hero and stay out of the coarse search;
    `shape` is GREY for a hero cut from its portrait as a ban shows it, GREY_HEAD for a grey copy of a hero icon, else
    the shape of its kind; `frame` is where a cut lies in the portrait: side, left and top in widths of the portrait."""

    kind: str
    id: str
    picture: np.ndarray
    coarse: bool = True
    shape: str = ""
    frame: tuple[float, float, float] | None = None

    @property
    def compared_as(self) -> str:
        return self.shape or SHAPE_OF_KIND[self.kind]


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
    # Found grey, as a ban shows a hero.
    grey: bool = False


def _greyed(lab: np.ndarray) -> np.ndarray:
    """Lab pixels with their colour dropped, lightness kept, as the coarse nets take them."""
    out = lab.copy()
    out[..., 1:] = 0
    return out


def _grey_share(lab: np.ndarray) -> np.ndarray:
    """Share of grey pixels along the last but one axis (the pixels of each window)."""
    return ((lab[..., 1:] ** 2).sum(-1) < GREY_PIXEL ** 2).mean(-1)


class _Group:
    def __init__(self, shape: str, indexes: np.ndarray, templates: list[Template]):
        self.shape = shape
        self.grey = shape in GREY_SHAPES
        # Cuts of portraits are compared by lightness alone; grey heads, like colour icons, in Lab.
        self.lightness = shape == GREY
        self.colour_weight = GREY_COLOUR_WEIGHT if self.lightness else COLOUR_WEIGHT
        self.contrast_weight = GREY_CONTRAST_WEIGHT if self.lightness else CONTRAST_WEIGHT
        self.indexes = indexes
        self.fine_mask = shape_mask(FINE_SIDE, shape)
        labs = np.stack([self.seen(icon_lab(templates[i].picture, FINE_SIDE))[self.fine_mask] for i in indexes])
        self.unit, self.mean, self.rms = describe(labs)

    def seen(self, lab: np.ndarray) -> np.ndarray:
        """Pixels as this group compares them: lightness alone for the cuts of portraits."""
        return lab[..., :1] if self.lightness else lab

    def scores(self, patches: np.ndarray) -> np.ndarray:
        """Scores of windows (n, FINE_SIDE, FINE_SIDE, 3) against every template of the group; a colour window scores
        nothing against grey templates."""
        pixels = patches[:, self.fine_mask, :]
        if not self.grey:
            return scores(*describe(pixels), self.unit, self.mean, self.rms, self.colour_weight, self.contrast_weight)
        s = np.full((len(patches), len(self.indexes)), -9.0, np.float32)
        rows = np.flatnonzero(_grey_share(pixels) >= GREY_SHARE)
        if len(rows):
            s[rows] = scores(*describe(self.seen(pixels[rows])), self.unit, self.mean, self.rms, self.colour_weight,
                             self.contrast_weight)
        return s


class TemplateSet:
    def __init__(self, templates: list[Template], threads: int | None = None):
        if not templates:
            raise ValueError("No templates to look for.")
        threads = threads or max(1, min(4, os.cpu_count() or 1))
        templates = list(templates) + [Template(t.kind, t.id, greyed(t.picture), t.coarse, GREY_HEAD)
                                       for t in templates if t.kind in GREY_KINDS and not t.shape]
        self.templates = templates
        self.keys = np.array([f"{t.kind}:{t.id}" for t in templates])
        shapes = np.array([t.compared_as for t in templates])
        self.groups: dict[str, _Group] = {}
        self.nets: dict[str, tuple[np.ndarray, CoarseNet]] = {}
        for shape in SHAPES:
            indexes = np.flatnonzero(shapes == shape)
            if len(indexes) == 0:
                continue
            group = _Group(shape, indexes, templates)
            self.groups[shape] = group
            coarse = np.array([i for i in indexes if templates[i].coarse])
            if len(coarse) == 0:
                continue
            mask = shape_mask(COARSE_SIDE, shape)
            labs = [_soften(icon_lab(templates[i].picture, COARSE_SIDE))[mask] for i in coarse]
            labs = np.stack([_greyed(lab) if group.lightness else lab for lab in labs])
            unit, mean, rms = describe(labs)
            self.nets[shape] = (coarse, CoarseNet(mask, unit, mean, rms, COARSE_DIMS, threads, COARSE_STRIDE,
                                                  group.colour_weight, group.contrast_weight))
        self.lookalikes = self._lookalikes()
        # The cuts of every portrait, with their frames, so that a cut found can tell where the others would lie.
        self.cuts_of: dict[str, np.ndarray] = {}
        self.frames = np.full((len(templates), 3), np.nan, np.float64)
        for i, t in enumerate(templates):
            if t.frame is not None:
                self.frames[i] = t.frame
                self.cuts_of.setdefault(self.keys[i], []).append(i)
        self.cuts_of = {key: np.array(cuts) for key, cuts in self.cuts_of.items()}
        # Only kind, id, shape and frame are read from here on; the pictures would hold much memory for nothing.
        self.templates = [replace(t, picture=_NO_PICTURE) for t in templates]

    def _lookalikes(self) -> list[set[str]]:
        """For every template, the other things whose pictures look the same (variants of one spell, for example)."""
        alike: list[set[str]] = [set() for _ in self.templates]
        for group in self.groups.values():
            for start in range(0, len(group.indexes), LOOKALIKE_CHUNK):
                rows = slice(start, start + LOOKALIKE_CHUNK)
                s = scores(group.unit[rows], group.mean[rows], group.rms[rows], group.unit, group.mean, group.rms,
                           group.colour_weight, group.contrast_weight)
                for row, i in enumerate(group.indexes[rows]):
                    for col in np.flatnonzero(s[row] >= LOOKALIKE):
                        j = group.indexes[col]
                        if self.keys[j] != self.keys[i]:
                            alike[i].add(self.keys[j])
        return alike


def _soften(lab: np.ndarray) -> np.ndarray:
    return cv2.GaussianBlur(lab, (0, 0), COARSE_BLUR, borderType=cv2.BORDER_REPLICATE)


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


def _distinct(found: list, most: int) -> list:
    """The best `most` candidates, near copies of one window (the next size, a pixel away) taken as one."""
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
        if len(kept) == most:
            break
        alive[i + 1:] &= _ious(boxes[i], boxes[i + 1:]) < 0.5
    return kept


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
        candidates += self._reframe(pyramid, candidates)
        timings["reframe"] = time.perf_counter() - started - timings["coarse"]
        fitted = self._fit(pyramid, candidates)
        timings["fit"] = time.perf_counter() - started - timings["coarse"] - timings["reframe"]
        found = self._check(pyramid, fitted)
        timings["check"] = time.perf_counter() - started - timings["coarse"] - timings["reframe"] - timings["fit"]
        if factor < 1.0:
            for f in found:
                f.box = tuple(v / factor for v in f.box)
        return found

    # 1. coarse search ------------------------------------------------------------------------------------------------
    def _coarse(self, lab: np.ndarray):
        """Candidates of the colour templates, then of each grey shape: each family has its own peaks and its own
        share of the candidates, so grey panels never push a colour icon out."""
        height, width = lab.shape[:2]
        side = max(MIN_SIDE, MIN_SIDE_SHARE * max(height, width))
        largest = 0.95 * min(height, width)
        families = [[s for s in self.t.nets if s not in GREY_SHAPES]] + [[s] for s in GREY_SHAPES if s in self.t.nets]
        most = {GREY: GREY_CANDIDATES, GREY_HEAD: GREY_HEAD_CANDIDATES}
        found: list[list] = [[] for _ in families]
        while side <= largest:
            f = COARSE_SIDE / side
            small = cv2.resize(lab, (max(COARSE_SIDE + 2, round(width * f)), max(COARSE_SIDE + 2, round(height * f))),
                               interpolation=cv2.INTER_AREA)
            small = _soften(small)
            for family, shapes in enumerate(families):
                best = None
                for shape in shapes:
                    net = self.t.nets[shape][1]
                    seen = _greyed(small) if self.t.groups[shape].lightness else small
                    b = net.run(np.ascontiguousarray(seen.transpose(2, 0, 1)[None]))
                    if shape in GREY_SHAPES:
                        share = _coarse_grey_share(small, shape_mask(COARSE_SIDE, shape), b.shape)
                        b = np.where(share >= GREY_SHARE, b, -9.0)
                    best = b if best is None else np.maximum(best, b)
                peaks = (best >= cv2.dilate(best, np.ones((3, 3), np.uint8))) & (best > COARSE_THRESHOLD)
                ys, xs = np.nonzero(peaks)
                if len(ys) > PEAKS_PER_SCALE:
                    keep = np.argsort(-best[ys, xs])[:PEAKS_PER_SCALE]
                    ys, xs = ys[keep], xs[keep]
                if len(ys):
                    found[family] += self._peaks(small, ys, xs, f, side, shapes)
            side *= SCALE_STEP
        return [c for family, shapes in zip(found, families)
                for c in _distinct(family, most.get(shapes[0], CANDIDATES))]

    def _peaks(self, small, ys, xs, f, side, shapes):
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
        for shape in shapes:
            coarse, net = self.t.nets[shape]
            seen = _greyed(small) if self.t.groups[shape].lightness else small
            s = net.score_windows(seen, py.ravel(), px.ravel()).reshape(len(ys), len(dy), -1)
            if shape in GREY_SHAPES:
                pixels = small[py.ravel()[:, None] + net.mask_yx[0][None, :],
                               px.ravel()[:, None] + net.mask_yx[1][None, :]]
                s[(_grey_share(pixels) < GREY_SHARE).reshape(len(ys), len(dy))] = -9.0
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

    # 2. other frames of a portrait -----------------------------------------------------------------------------------
    def _reframe(self, pyramid: "_Pyramid", candidates):
        """A grey candidate is one cut of a portrait, the one the coarse search knows, found where the screen may show
        a larger or another part of it. Every cut of that portrait says where the window would lie if the screen showed
        that cut; the best of them is one more candidate, with that cut to fit."""
        if GREY not in self.t.groups:
            return []
        group = self.t.groups[GREY]
        height, width = pyramid.levels[0].shape[:2]
        boxes, cuts, owners = [], [], []
        for row, (_, (x, y, side, _), indexes) in enumerate(candidates):
            first = indexes[0] if indexes else None
            if first is None or self.t.templates[first].compared_as != GREY:
                continue
            all_cuts = self.t.cuts_of[self.t.keys[first]]
            f0 = self.t.frames[first]
            frames = self.t.frames[all_cuts]
            scale = side / f0[0]
            b = np.column_stack([x + (frames[:, 1] - f0[1]) * scale, y + (frames[:, 2] - f0[2]) * scale,
                                 frames[:, 0] * scale])
            inside = ((b[:, 0] >= -1) & (b[:, 1] >= -1) & (b[:, 0] + b[:, 2] <= width + 1)
                      & (b[:, 1] + b[:, 2] <= height + 1) & (b[:, 2] >= REFRAME_SMALLEST * side))
            boxes.append(b[inside])
            cuts.append(all_cuts[inside])
            owners.append(np.full(int(inside.sum()), row))
        if not boxes or not sum(len(b) for b in boxes):
            return []
        boxes, cuts, owners = np.vstack(boxes), np.concatenate(cuts), np.concatenate(owners)
        s = np.empty(len(boxes), np.float32)
        # In chunks: every candidate brings a hundred windows or more.
        for start in range(0, len(boxes), REFRAME_CHUNK):
            rows = slice(start, start + REFRAME_CHUNK)
            pixels = pyramid.windows(boxes[rows])[:, group.fine_mask, :]
            unit, mean, rms = describe(group.seen(pixels))
            columns = np.searchsorted(group.indexes, cuts[rows])
            contrast = np.log(np.maximum(rms, 1e-3)) - np.log(np.maximum(group.rms[columns], 1e-3))
            colour = ((mean - group.mean[columns]) ** 2).sum(1)
            chunk = ((unit * group.unit[columns]).sum(1) - group.colour_weight * colour
                     - group.contrast_weight * contrast ** 2)
            chunk[_grey_share(pixels) < GREY_SHARE] = -9.0
            s[rows] = chunk
        more = []
        for row in np.unique(owners):
            mine = np.flatnonzero(owners == row)
            best = mine[s[mine].argmax()]
            if s[best] > candidates[row][0] - REFRAME_SLACK:
                x, y, side = (float(v) for v in boxes[best])
                more.append((float(s[best]), (x, y, side, side), [int(cuts[best])]))
        return more

    # 3. fine fit -----------------------------------------------------------------------------------------------------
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
        n, tries = len(candidates), len(boxes) // len(candidates)
        inside = inside.reshape(n, tries, 1)
        # Each candidate's own best templates per shape, as columns of that shape's group; -1 pads the rows.
        columns = {}
        for shape, group in self.t.groups.items():
            c = np.full((n, TOP_TEMPLATES), -1, np.int64)
            for row, (_, _, indexes) in enumerate(candidates):
                wanted = [i for i in indexes if self.t.templates[i].compared_as == shape]
                c[row, :len(wanted)] = np.searchsorted(group.indexes, wanted)
            if (c >= 0).any():
                columns[shape] = c
        best = np.full(n, -9.0, np.float32)
        best_try = np.zeros(n, np.int64)
        # Small chunks keep the arrays in the cache, and the windows of hundreds of candidates out of memory.
        for start in range(0, n, FIT_CHUNK):
            rows = slice(start, start + FIT_CHUNK)
            count = min(FIT_CHUNK, n - start)
            patches = pyramid.windows(boxes[start * tries:(start + count) * tries])
            patches = patches.reshape(count, tries, FINE_SIDE, FINE_SIDE, 3)
            for shape, c in columns.items():
                if not (c[rows] >= 0).any():
                    continue
                group = self.t.groups[shape]
                s = _fit_scores(group, patches, c[rows])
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

    # 4. check --------------------------------------------------------------------------------------------------------
    def _check(self, pyramid: "_Pyramid", fitted) -> list[Found]:
        if not fitted:
            return []
        found = []
        for start in range(0, len(fitted), CHECK_CHUNK):
            part = fitted[start:start + CHECK_CHUNK]
            patches = pyramid.windows(np.array([box[:3] for _, box in part], np.float64))
            everything = np.full((len(part), len(self.t.templates)), -9.0, np.float32)
            for group in self.t.groups.values():
                everything[:, group.indexes] = group.scores(patches)
            found += [f for f in (self._found(s, box) for s, (_, box) in zip(everything, part)) if f is not None]
        # A smaller find inside a larger one of its kind is dropped whatever it scored.
        found = [f for f in found if not any(
            o is not f and o.kind == f.kind and o.box[2] >= NESTED * f.box[2] and _inside(f.box, o.box) > 0.8
            for o in found)]
        found.sort(key=lambda f: -f.score)
        kept: list[Found] = []
        for f in found:
            # A grey find half inside a find of another kind is a part of that picture read as something else.
            if any(_iou(f.box, k.box) > 0.4 or _inside(f.box, k.box) > (
                    SAME_KIND_OVERLAP if k.kind == f.kind else 0.5 if f.grey else 0.8) for k in kept):
                continue
            kept.append(f)
        return kept

    def _found(self, s: np.ndarray, box) -> Found | None:
        """The thing a window's scores against every template name, or None when no one is clear enough."""
        best = int(s.argmax())
        score = float(s[best])
        shape = self.t.templates[best].compared_as
        grey = shape in GREY_SHAPES
        if score < (GREY_ACCEPT if shape == GREY else GREY_HEAD_ACCEPT if grey else ACCEPT):
            return None
        order = np.argsort(-s)
        key = self.t.keys[best]
        alike = self.t.lookalikes[best]
        rival = next((o for o in order[1:] if self.t.keys[o] != key and self.t.keys[o] not in alike), None)
        margin = float(s[best] - s[rival]) if rival is not None else 1.0
        if margin < MARGIN:
            return None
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
        return Found(template.kind, template.id, box, score, margin, score >= SURE and margin >= SURE_MARGIN,
                     [tuple(a.split(":", 1)) for a in alternatives], grey)


def _coarse_grey_share(small: np.ndarray, mask: np.ndarray, shape: tuple[int, int]) -> np.ndarray:
    """Share of grey pixels inside the mask of every window the coarse net scores, on its grid of stride two."""
    grey = ((small[:, :, 1] ** 2 + small[:, :, 2] ** 2) < GREY_PIXEL ** 2).astype(np.float32)
    kernel = mask.astype(np.float32) / mask.sum()
    share = cv2.filter2D(grey, -1, kernel, anchor=(0, 0), borderType=cv2.BORDER_REPLICATE)
    return share[::COARSE_STRIDE, ::COARSE_STRIDE][:shape[0], :shape[1]]


def _fit_scores(group: _Group, patches: np.ndarray, columns: np.ndarray) -> np.ndarray:
    """Scores (candidates, tries, templates) of each candidate's windows against its own templates of one group."""
    n, tries = patches.shape[:2]
    pixels = patches.reshape(n * tries, FINE_SIDE * FINE_SIDE, 3)[:, group.fine_mask.ravel()]
    unit, mean, rms = describe(group.seen(pixels))
    safe = np.maximum(columns, 0)
    drawing = np.matmul(unit.reshape(n, tries, -1), group.unit[safe].transpose(0, 2, 1))
    colour = ((mean.reshape(n, tries, 1, -1) - group.mean[safe][:, None]) ** 2).sum(3)
    contrast = np.log(np.maximum(rms, 1e-3)).reshape(n, tries, 1) - np.log(np.maximum(group.rms[safe], 1e-3))[:, None]
    s = drawing - group.colour_weight * colour - group.contrast_weight * contrast ** 2
    if group.grey:
        s[(_grey_share(pixels) < GREY_SHARE).reshape(n, tries)] = -9.0
    return s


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
