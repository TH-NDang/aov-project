"""
Reads one screenshot of the game's hero ranking page (ADR-025): the rows it shows, each with its numbers, the hero's
portrait and the role written under the name.

The page is a web view that draws its figures in one condensed typeface, so a number is read by comparing its glyphs
with stored ones rather than by a general text reader. Positions are taken from the figures themselves: the page's side
margins move with the phone's navigation bar and the list stops anywhere while scrolling.
"""

from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent

# The page was measured on a 2400x1080 phone; other heights scale by these units.
BASE_HEIGHT = 1080

# Where the list starts, below the column titles, and the figures' columns, as parts of the picture. The page fades rows
# out as they leave by the top, so a portrait there has lost its colours.
LIST_TOP = 0.36
FADE_BOTTOM = 0.385
FIGURES_LEFT, FIGURES_RIGHT = 0.30, 0.905
# Columns of both boards that the collector's floating button at the page's side leaves free.
LINE_LEFT, LINE_RIGHT = 0.40, 0.68

# From the top of a row's figures to its portrait, and the portrait's side.
PORTRAIT_SIDE = 88
PORTRAIT_ABOVE = {"RATES": 9, "FIGURES": 26}
ROLE_AT = (252, 52, 130, 34)
"""The role under the name: left edge, distance below the portrait's top, width, height."""

GLYPH_SIZE = (20, 28)
FACE_SIZE = 32
FACE_TRIM = 6
"""Pixels cut from a portrait's edges: its rounded corners show the page behind."""

SURE_GLYPH = 0.23
SURE_FACE = 0.085
CLEAR_FACE = 1.35
"""How much farther the second nearest portrait must be for a match to count."""

COLUMNS = {
    # The game's own tier is read only to lay a line onto its columns; the site works tiers out itself (ADR-068).
    "RATES": ("TIER", "WIN_RATE", "PICK_RATE", "BAN_RATE"),
    "FIGURES": ("DAMAGE_DEALT", "KILLS", "GOLD", "DAMAGE_TAKEN", "ASSISTS"),
}


@dataclass
class Number:
    text: str
    box: tuple[int, int, int, int]
    """Left, top, right, bottom in the picture's pixels."""
    distance: float
    """How far the least certain glyph is from the stored one it was read as."""


@dataclass
class Row:
    board: str
    top: int
    numbers: list[Number] = field(default_factory=list)
    face: np.ndarray | None = None
    role: np.ndarray | None = None

    @property
    def whole(self) -> bool:
        return len(self.numbers) == len(COLUMNS[self.board])

    @property
    def sure(self) -> bool:
        return self.whole and all(number.distance <= SURE_GLYPH for number in self.numbers)


def load(path) -> np.ndarray:
    return np.asarray(Image.open(path).convert("RGB")).astype(np.int16)


def runs(indexes: np.ndarray, gap: int = 1) -> list[np.ndarray]:
    """Consecutive indexes, a step above `gap` starting a new run."""
    return np.split(indexes, np.where(np.diff(indexes) > gap)[0] + 1) if len(indexes) else []


def ink(picture: np.ndarray) -> np.ndarray:
    """The figures' pixels: white and gold are bright in red where the blue page is dark; the bars under rates go."""
    height, width, _ = picture.shape
    mask = (picture[..., 0] > 150) & (picture[..., 1] > 130)
    mask[: int(LIST_TOP * height)] = False
    mask[:, : int(FIGURES_LEFT * width)] = False
    mask[:, int(FIGURES_RIGHT * width) :] = False

    longest = int(90 * height / BASE_HEIGHT)
    for y in np.where(mask.sum(1) > longest)[0]:
        for run in runs(np.where(mask[y])[0]):
            if len(run) > longest:
                mask[y, max(run[0] - 2, 0) : run[-1] + 3] = False
    return mask


def bands(mask: np.ndarray) -> list[tuple[int, int]]:
    """Top and bottom of every line of figures that is whole; a line cut by the picture's edge is left out."""
    height, width = mask.shape
    unit = height / BASE_HEIGHT
    left, right = int(LINE_LEFT * width), int(LINE_RIGHT * width)
    # The rightmost columns may lie under a floating button, so they do not decide where a line is.
    lines = runs(np.where(mask[:, :right].sum(1) > 2)[0], gap=int(4 * unit))
    found = []
    for line in lines:
        if len(line) > 62 * unit:
            # The button lies left of the figures and its letters run on above or below them.
            line = line[mask[line, left:right].sum(1) > 2]
        if 38 * unit <= len(line) <= 62 * unit and line[-1] + 1 < height - 2:
            found.append((int(line[0]), int(line[-1]) + 1))
    return found


def glyph_boxes(mask: np.ndarray, band: tuple[int, int]) -> list[list[tuple[int, int, int, int]]]:
    """The glyphs of a line, gathered into numbers by the gaps between them."""
    top, bottom = band
    strip = mask[top:bottom]
    gap = 16 * mask.shape[0] / BASE_HEIGHT
    numbers: list[list[tuple[int, int, int, int]]] = []
    for columns in runs(np.where(strip.any(0))[0]):
        left, right = int(columns[0]), int(columns[-1]) + 1
        rows = np.where(strip[:, left:right].any(1))[0]
        box = (left, top + int(rows[0]), right, top + int(rows[-1]) + 1)
        if numbers and left - numbers[-1][-1][2] <= gap:
            numbers[-1].append(box)
        else:
            numbers.append([box])
    return numbers


def outline(boxes) -> tuple[int, int, int, int]:
    return (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))


def glyph_feature(picture: np.ndarray, box, whole) -> np.ndarray:
    """A glyph's shape at one size, followed by its width, height and place within its number."""
    left, top, right, bottom = box
    shade = np.clip((picture[top:bottom, left:right, 0] - 90) / 150, 0, 1)
    shape = Image.fromarray((shade * 255).astype(np.uint8)).resize(GLYPH_SIZE, Image.Resampling.BILINEAR)
    height = whole[3] - whole[1]
    place = np.array([(right - left) / height, (bottom - top) / height, (top - whole[1]) / height])
    return np.concatenate([np.asarray(shape, dtype=np.float32).ravel() / 255, place * 12])


def face_feature(picture: np.ndarray) -> np.ndarray:
    """A portrait's colours at a small size, free of how bright the picture is overall."""
    inner = picture[FACE_TRIM:-FACE_TRIM, FACE_TRIM:-FACE_TRIM].astype(np.uint8)
    small = Image.fromarray(inner).resize((FACE_SIZE, FACE_SIZE), Image.Resampling.BOX)
    return np.asarray(small, dtype=np.float32) / 255


def apart(a: np.ndarray, b: np.ndarray) -> float:
    return float(np.abs(a - b).mean())


class Glyphs:
    """The stored glyphs of the page's typeface."""

    def __init__(self, stored: dict[str, np.ndarray]):
        self.names = list(stored)
        self.shapes = np.stack([stored[name] for name in self.names])

    @classmethod
    def load(cls, path=HERE / "glyphs.npz"):
        with np.load(path) as file:
            return cls({name: file["shapes"][i] for i, name in enumerate(str(file["names"]))})

    def read(self, feature: np.ndarray) -> tuple[str, float]:
        far = np.sqrt(((self.shapes - feature) ** 2).mean(1))
        nearest = int(far.argmin())
        return self.names[nearest], float(far[nearest])


def read_board(picture: np.ndarray, glyphs: Glyphs) -> list[Row]:
    """Every row whose figures are in full view, top to bottom."""
    height, width, _ = picture.shape
    unit = height / BASE_HEIGHT
    mask = ink(picture)

    found = []
    for band in bands(mask):
        numbers = []
        for boxes in glyph_boxes(mask, band):
            whole = outline(boxes)
            letters = [glyphs.read(glyph_feature(picture, box, whole)) for box in boxes]
            numbers.append(Number("".join(c for c, _ in letters), whole, max(far for _, far in letters)))
        found.append((band, numbers))

    board = board_of([numbers for _, numbers in found])
    if board is None:
        return []

    left = portrait_left(picture)
    centres = column_centres(board, [numbers for _, numbers in found])
    rows = []
    for (top, _), numbers in found:
        row = Row(board, top, in_columns(numbers, centres, 45 * unit))
        face_top = int(round(top - PORTRAIT_ABOVE[board] * unit))
        side = int(round(PORTRAIT_SIDE * unit))
        if face_top >= FADE_BOTTOM * height and face_top + side <= height:
            row.face = face_feature(picture[face_top : face_top + side, left : left + side])
        role_left = left + int((ROLE_AT[0] - 142) * unit)
        role_top = face_top + int(ROLE_AT[1] * unit)
        role = picture[role_top : role_top + int(ROLE_AT[3] * unit), role_left : role_left + int(ROLE_AT[2] * unit)]
        if role.shape[0] == int(ROLE_AT[3] * unit):
            row.role = role_feature(role)
        rows.append(row)
    return rows


def role_feature(picture: np.ndarray) -> np.ndarray:
    """The role's letters against the page: how much brighter than the row's own ground each point is."""
    shade = picture[..., 0].astype(np.float32)
    ground = np.median(shade, axis=1, keepdims=True)
    return np.clip((shade - ground) / 70, 0, 1)


def board_of(lines: list[list[Number]]) -> str | None:
    """The rates end in a percent sign, the match figures never do."""
    texts = [number.text for numbers in lines for number in numbers]
    if not texts:
        return None
    return "RATES" if sum(text.endswith("%") for text in texts) * 2 >= len(texts) else "FIGURES"


def column_centres(board: str, lines: list[list[Number]]) -> list[float]:
    """The middle of every column, from the lines of this picture that hold at least one number for each."""
    count = len(COLUMNS[board])
    middles = [[(n.box[0] + n.box[2]) / 2 for n in numbers[:count]] for numbers in lines if len(numbers) >= count]
    return list(np.median(np.array(middles), axis=0)) if middles else []


def in_columns(numbers: list[Number], centres: list[float], reach: float) -> list[Number]:
    """The numbers that stand in the board's columns: the heroes it is strong against and a floating button do not."""
    kept = []
    for centre in centres:
        near = [n for n in numbers if abs((n.box[0] + n.box[2]) / 2 - centre) <= reach]
        if len(near) == 1:
            kept.append(near[0])
    return kept


def portrait_left(picture: np.ndarray) -> int:
    """The portraits' left edge: the two columns one portrait apart where the list steps off the plain page most."""
    height, width, _ = picture.shape
    part = picture[int(0.40 * height) : int(0.98 * height)].sum(2)
    share = (np.abs(part[:, 1:] - part[:, :-1]) > 36).mean(0)
    side = int(round(PORTRAIT_SIDE * height / BASE_HEIGHT))
    start, stop = int(0.03 * width), int(0.12 * width)
    both = np.minimum(share[start:stop], share[start + side : stop + side])
    return start + int(both.argmax()) + 1
