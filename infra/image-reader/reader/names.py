"""Names of the catalogue found in lines of text read from a picture.

OCR of game screens drops or swaps tone marks and runs words together, so names and lines are compared without marks,
case or punctuation, word window by word window, and a name is taken when it is close enough to one window.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from difflib import SequenceMatcher

# How close a window of a line must be to a name; short names must match exactly.
CLOSE = 0.86
SHORT = 4
# A name of one letter (a player's alias such as "X") would be found in every stray letter read from a picture.
MIN_LETTERS = 2
COUNT = re.compile(r"(?:[x×]\s*(\d{1,2})\b|\b(\d{1,2})\s*[x×])", re.IGNORECASE)


def plain(text: str) -> str:
    """Lower case, no marks, đ as d, words split by single spaces."""
    text = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    text = "".join(c for c in text if unicodedata.category(c) != "Mn")
    return " ".join(re.sub(r"[^\w]+", " ", text).split())


@dataclass(frozen=True)
class Name:
    id: str
    kind: str
    text: str


@dataclass
class NameHit:
    name: Name
    line: int
    score: float
    count: int | None


def find_names(lines: list[str], names: list[Name]) -> list[NameHit]:
    """Every name found in the lines, at most once per line and name; when names overlap, the longest wins."""
    prepared = [(name, plain(name.text)) for name in names]
    prepared = [(name, words) for name, words in prepared if len(words.replace(" ", "")) >= MIN_LETTERS]
    hits: list[NameHit] = []
    for number, line in enumerate(lines):
        words = plain(line).split()
        if not words:
            continue
        found: list[tuple[float, int, int, Name]] = []
        for name, text in prepared:
            size = len(text.split())
            best = (0.0, 0, 0)
            for width in {max(1, size - 1), size, size + 1}:
                for start in range(0, max(1, len(words) - width + 1)):
                    window = " ".join(words[start:start + width])
                    if len(text) <= SHORT:
                        score = 1.0 if window == text else 0.0
                    else:
                        matcher = SequenceMatcher(None, text, window, autojunk=False)
                        # The quick ratios are upper bounds of the ratio and skip most windows cheaply.
                        if matcher.real_quick_ratio() < CLOSE or matcher.quick_ratio() < CLOSE:
                            continue
                        score = matcher.ratio()
                    if score > best[0]:
                        best = (score, start, start + width)
            if best[0] >= CLOSE:
                found.append((best[0], best[1], best[2], name))
        # A longer name that covers a shorter one wins it: a two-word name over its second word alone.
        found.sort(key=lambda f: (-(f[2] - f[1]), -f[0]))
        taken: list[tuple[int, int]] = []
        for score, start, end, name in found:
            if any(start < e and s < end for s, e in taken):
                continue
            taken.append((start, end))
            hits.append(NameHit(name, number, score, _count(line)))
    return hits


def _count(line: str) -> int | None:
    match = COUNT.search(line)
    if not match:
        return None
    value = int(match.group(1) or match.group(2))
    return value if 1 <= value <= 10 else None
