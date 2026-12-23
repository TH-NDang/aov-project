"""Reads the stats screen a broadcast shows after a game (ADR-061): each team's K/D/A, gold, towers and objectives, and
each player's K/D/A and the damage they dealt and took.

The screens of 2026 share their words (K/D/A, GOLD, TOWER, DRAGON, SLAYER, BOSS) but not their places, so the reader
finds the words first. A team's numbers stand on the row of a word: the left team's before it, the right team's after
it. The players' K/D/A are the other lines of three numbers, in two columns of five rows; a player's damage is the pair
of numbers in thousands nearest the player's row, the damage dealt above the damage taken. Some screens put each number
at the end of its bar; there the place of a number must follow its size, and a number off that line is left out.

Every reading is checked: the five players' kills, deaths and assists must add up to their team's, or the players'
K/D/A of that team are left out.

Some broadcasts show a table of their own instead (the Thai league of 2026): VICTORY and DEFEAT over two columns of five
players, a page of each player's K/D/A and gold, then a page of the damage each dealt and took. It has no team rows: a
team's K/D/A there is its players' sum, which must mirror the other team's.
"""

from __future__ import annotations

import re
import statistics
from collections import Counter
from difflib import SequenceMatcher

import observer_panel

NAME = "end-stats-2026"
# The words of the team rows, as a screen writes them once folded to small letters. The K of K/D/A in the type of the
# Taiwanese league of spring 2026 reads as an R or a W.
WORDS = {"kda": ("kda", "rda", "wda"), "gold": ("gold",), "towers": ("tower", "towers"), "dragons": ("dragon", "dragons"),
         "slayers": ("slayer", "slayers"), "bosses": ("boss", "bosses")}
WORD_SCORE = 0.75
# The words of one screen stand in one column: their centres differ by at most this many pixels across.
WORD_COLUMN = 90
# A team's number stands at most this far from its word.
WORD_REACH = 330
# Two lines are on one row when their centres differ by less than this share of the taller one.
SAME_ROW = 0.7
# Letters the screens' digits are read as, inside a number.
DIGITS = str.maketrans({"O": "0", "o": "0", "D": "0", "Q": "0", "S": "5", "s": "5", "I": "1", "l": "1", "|": "1",
                        "i": "1", "B": "8", "Z": "2", "z": "2", "g": "9", "q": "9"})
_D = r"[0-9OoDQSsIl|iBZzgq]"
KDA = re.compile(rf"(?<![0-9A-Za-z]){_D}{{1,2}}\s*/\s*{_D}{{1,2}}\s*/\s*{_D}{{1,2}}(?![0-9A-Za-z])")
THOUSANDS = re.compile(rf"^\W*({_D}{{1,3}}(?:[.,]{_D}{{1,2}})?)\s*[kK]\W*$|^\W*({_D}{{1,3}}[.,]{_D}{{1,2}})\W*$")
GOLD = re.compile(r"^(\d{1,3})(?:[.,](\d{3}))$|^(\d{1,3}(?:[.,]\d{1,2})?)[kK]$|^(\d{3,6})$", re.ASCII)
# Most damage one player deals or takes in a game, in the screens of 2026, and the least a number of a whole game can
# be: a read below it lost a digit.
MOST_DAMAGE = 400_000
LEAST_DAMAGE = 3_000
# The least and the most gold a team ends a game of 2026 with, with room to spare: a team ends a game of six minutes
# near 16,000 and one of 47 minutes near 172,000.
LEAST_TEAM_GOLD, MOST_TEAM_GOLD = 10_000, 250_000
# A short read that ends in k: a number in thousands, whatever its digits were read as.
NUMBERISH = re.compile(r"^\W*[0-9A-Za-z]{1,4}(?:[.,][0-9A-Za-z]{1,2})?\s*[kK]\W*$")
# Share of a frame's damage numbers that must read for any of them to be kept.
DAMAGE_READ = 0.6
# A player's damage stands at most this many pixels across from the column of K/D/A.
NUMBER_REACH = 450
# A number at the end of its bar: the line through the numbers must fit this well, and a number this far off it (in
# pixels) is left out.
BAR_FIT = 0.9
BAR_OFF = 18

TABLE = "end-stats-table-2026"
# The banner over the table: both words side by side.
BANNER = ("victory", "defeat")
# A player's K/D/A and gold on the first page ("0 / 4 / 4 / 4692"); the reader drops a slash now and then.
_N = rf"{_D}{{1,2}}"
KDA_GOLD = re.compile(rf"(?<![0-9A-Za-z])({_N})\s*(/|\s)\s*({_N})\s*(/|\s)\s*({_N})\s*(/|\s)\s*({_D}{{3,5}})"
                      rf"(?![0-9A-Za-z])")
# A number in full on the second page (41870).
WHOLE = re.compile(rf"^\W*({_D}{{4,6}})\W*$")
# A read of a row's K/D/A starting further in than this (in pixels) from where the column's start lost its first
# number; one starting a little before it (by up to ROW_BEFORE) read a mark in front of it.
ROW_START, ROW_BEFORE = 12, 40
# Reads of one row stand this close in height.
ROW_REACH = 25
# The two columns of the table stand at least this far apart, and a page's columns of numbers this far.
TABLE_GAP = 300
NUMBER_GAP = 60
# Where a row's name stands from the start of its numbers: on the row and to the left on the first page, just above
# them on the second.
NAME_LEFT, NAME_ABOVE = 260, 50
# What each page of a table shows; a stats screen shows them all.
KEYS = ("kda", "gold", "dealt", "taken")


def folded(text: str) -> str:
    return "".join(ch for ch in text.lower() if ch.isalpha())


def _box(line) -> tuple[float, float, float, float]:
    return tuple(float(v) for v in line.box)


def _cy(line) -> float:
    x, y, w, h = _box(line)
    return y + h / 2


def _same_row(a, b) -> bool:
    return abs(_cy(a) - _cy(b)) < SAME_ROW * max(_box(a)[3], _box(b)[3])


def word_of(text: str) -> str | None:
    """The team row a line names, if it is one of the screen's words."""
    letters = folded(text)
    if not 3 <= len(letters) <= 8:
        return None
    best, score = None, 0.0
    for key, spellings in WORDS.items():
        for spelling in spellings:
            s = SequenceMatcher(None, letters, spelling).ratio()
            if s > score:
                best, score = key, s
    return best if score >= WORD_SCORE else None


def kda_of(text: str) -> tuple[tuple[int, int, int], str] | None:
    """The K/D/A in a line and what is left of the line around it."""
    m = KDA.search(text)
    if not m:
        return None
    parts = [int(p.translate(DIGITS)) for p in re.split(r"\s*/\s*", m.group(0).strip())]
    return (parts[0], parts[1], parts[2]), (text[:m.start()] + " " + text[m.end():]).strip()


def thousands_of(text: str) -> int | None:
    """A number in thousands as a screen writes it (43.3k, 27k, 45.48), in units."""
    m = THOUSANDS.match(text.strip())
    if not m:
        return None
    number = (m.group(1) or m.group(2)).translate(DIGITS).replace(",", ".")
    try:
        value = round(float(number) * 1000)
    except ValueError:
        return None
    return value if 0 < value <= MOST_DAMAGE else None


def gold_of(text: str) -> int | None:
    """A team's gold as a screen writes it: 47,942 or 28.337 in full, or 46.2k; a number no team ends a game with is a
    misread (a lost digit, a stray 0)."""
    value = _gold_of(text)
    return value if value is not None and LEAST_TEAM_GOLD <= value <= MOST_TEAM_GOLD else None


def _gold_of(text: str) -> int | None:
    if not text.isascii():
        return None
    clean = re.sub(r"[^0-9.,kK]", "", text.translate(DIGITS))
    m = GOLD.match(clean)
    if not m:
        return None
    if m.group(1):
        return int(m.group(1)) * 1000 + int(m.group(2))
    if m.group(3):
        return round(float(m.group(3).replace(",", ".")) * 1000)
    return int(m.group(4))


def count_of(text: str) -> int | None:
    clean = text.strip().translate(DIGITS)
    return int(clean) if re.fullmatch(r"[0-9]{1,3}", clean) else None


def words_of(lines) -> dict:
    """The screen's words, kept to the one column most of them stand in: {key: line}."""
    found = [(word_of(l.text), l) for l in lines]
    found = [(k, l) for k, l in found if k]
    if not found:
        return {}
    centres = [_box(l)[0] + _box(l)[2] / 2 for _, l in found]
    middle = max(centres, key=lambda c: sum(abs(c - o) <= WORD_COLUMN for o in centres))
    out = {}
    for (k, l), c in zip(found, centres):
        # Of several reads of a word, the narrowest: a wider one ran into the number beside it ("0 TOWER").
        if abs(c - middle) <= WORD_COLUMN and (k not in out or _box(l)[2] < _box(out[k])[2]):
            out[k] = l
    return out


def is_screen(lines) -> bool:
    words = words_of(lines)
    return "kda" in words and "gold" in words and len(words) >= 4


def team_rows(lines, words: dict) -> tuple[dict, dict, tuple[float, float]]:
    """Each team's numbers on the rows of the words, left and right, and the span across of the numbers read."""
    parse = {"kda": lambda t: (kda_of(t) or (None,))[0], "gold": gold_of}
    left, right, span = {}, {}, [1e9, -1e9]
    word_lines = set(map(id, words.values()))
    for key, word in words.items():
        wx, _, ww, _ = _box(word)
        read = parse.get(key, count_of)
        row = [l for l in lines if id(l) not in word_lines and _same_row(l, word) and word_of(l.text) is None]
        before = [l for l in row if _box(l)[0] + _box(l)[2] <= wx + 5 and wx - (_box(l)[0] + _box(l)[2]) < WORD_REACH]
        after = [l for l in row if _box(l)[0] >= wx + ww - 5 and _box(l)[0] - (wx + ww) < WORD_REACH]
        across = [l for l in row if _box(l)[0] < wx + ww and _box(l)[0] + _box(l)[2] > wx]
        # A line the reader ran across the word carries both numbers.
        for l in across:
            tokens = [t for t in l.text.split() if read(t) is not None]
            if len(tokens) >= 2 and re.search(r"[0-9]", l.text):
                left.setdefault(key, read(tokens[0]))
                right.setdefault(key, read(tokens[-1]))
                span[0], span[1] = min(span[0], _box(l)[0]), max(span[1], _box(l)[0] + _box(l)[2])
        for side, near, pick in ((left, before, max), (right, after, min)):
            values = [(_box(l)[0] + (_box(l)[2] if pick is max else 0), read(l.text), l) for l in near]
            values = [v for v in values if v[1] is not None]
            if values and side.get(key) is None:
                x, value, l = pick(values, key=lambda v: v[0])
                side[key] = value
                span[0], span[1] = min(span[0], _box(l)[0]), max(span[1], _box(l)[0] + _box(l)[2])
    return left, right, (span[0], span[1])


def _inside(a, b) -> bool:
    """Whether most of line a lies inside line b's box."""
    ax, ay, aw, ah = _box(a)
    bx, by, bw, bh = _box(b)
    ox = max(0.0, min(ax + aw, bx + bw) - max(ax, bx))
    oy = max(0.0, min(ay + ah, by + bh) - max(ay, by))
    return ox * oy > 0.6 * aw * ah


def _columns(rows: list) -> list[list]:
    """The player rows in two columns, split at the widest gap across their centres."""
    if len(rows) < 2:
        return [rows, []]
    rows = sorted(rows, key=lambda r: r["x"])
    gaps = [(rows[i + 1]["x"] - rows[i]["x"], i) for i in range(len(rows) - 1)]
    _, at = max(gaps)
    return [rows[:at + 1], rows[at + 1:]]


def _unique_rows(rows: list) -> list:
    """One row a place: the reader reads a line twice at two sizes."""
    out = []
    for r in sorted(rows, key=lambda r: -len(folded(r["name"]))):
        if not any(abs(r["cy"] - o["cy"]) < 12 and abs(r["x"] - o["x"]) < 120 for o in out):
            out.append(r)
    return sorted(out, key=lambda r: r["cy"])


def player_rows(lines, words: dict, panel: tuple[float, float]) -> list[list[dict]]:
    """The players' rows of the two columns: K/D/A, name, place, damage."""
    word_lines = set(map(id, words.values()))
    rows_of_words = list(words.values())

    def in_panel(l) -> bool:
        x, _, w, _ = _box(l)
        return x + w > panel[0] - 30 and x < panel[1] + 30 and any(_same_row(l, word) for word in rows_of_words)

    rows = []
    for l in lines:
        if id(l) in word_lines or in_panel(l):
            continue
        found = kda_of(l.text)
        if not found:
            continue
        x, y, w, h = _box(l)
        rows.append({"kda": found[0], "name": found[1], "x": x + w / 2, "cy": _cy(l), "line": l, "h": h})
    columns = [_unique_rows(c) for c in _columns(rows)]
    # A short name ending in k (STARK) reads like a number: a read inside a player's line is part of it.
    rows_lines = [r["line"] for column in columns for r in column]
    reads = [l for l in lines if id(l) not in word_lines and not in_panel(l) and not kda_of(l.text)
             and word_of(l.text) is None and (NUMBERISH.match(l.text.strip()) or digits_of(l.text))
             and not any(_inside(l, row) for row in rows_lines)]
    for column in columns:
        _name_rows(column, lines, word_lines)
    _damage(columns, numbers_of(reads))
    return columns


def _name_rows(column: list[dict], lines, word_lines) -> None:
    """A row's name: what its K/D/A line carries besides the numbers, or the nearest word on its row."""
    for r in column:
        if len(folded(r["name"])) >= 2:
            continue
        near = [l for l in lines if id(l) not in word_lines and l is not r["line"] and _same_row(l, r["line"])
                and len(folded(l.text)) >= 2 and not kda_of(l.text) and thousands_of(l.text) is None
                and abs(_box(l)[0] + _box(l)[2] / 2 - r["x"]) < 300]
        if near:
            r["name"] = min(near, key=lambda l: abs(_box(l)[0] + _box(l)[2] / 2 - r["x"])).text


def digits_of(text: str) -> str | None:
    """The digits of a number read without its unit, when it has two or more: 43.3k gives 43.3."""
    clean = text.strip().translate(DIGITS).replace(",", ".")
    m = re.fullmatch(r"\W*([0-9]{1,3}(?:\.[0-9]{1,2})?)\s*[kK]?\W*", clean, re.ASCII)
    return m.group(1) if m and len(m.group(1).replace(".", "")) >= 2 else None


def numbers_of(reads) -> list[dict]:
    """The numbers in thousands on the screen, each from the reads over one place. The reader reads a number several
    times, at two sizes and in tiles; a number whose reads do not agree has no value, but keeps its place, so the rows
    around it still line up."""
    groups: list[list] = []
    for l in sorted(reads, key=lambda l: (_cy(l), _box(l)[0])):
        x, y, w, h = _box(l)
        for g in groups:
            gx, gy, gw, gh = _box(g[0])
            if abs(_cy(l) - _cy(g[0])) < 10 and abs(x + w / 2 - gx - gw / 2) < 30:
                g.append(l)
                break
        else:
            groups.append([l])
    out = []
    for g in groups:
        if not any(NUMBERISH.match(l.text.strip()) or thousands_of(l.text) for l in g):
            continue
        out.append({"value": _agreed(g), "x": min(_box(l)[0] for l in g),
                    "right": max(_box(l)[0] + _box(l)[2] for l in g), "cy": statistics.median(_cy(l) for l in g),
                    "h": statistics.median(_box(l)[3] for l in g)})
    return out


def _agreed(reads) -> int | None:
    """The number the reads of one place agree on. Only reads with the unit or a decimal point count: a read without
    them may have taken the k for a 1. A read much narrower than the widest saw part of the number; of the rest, the
    digits most reads give win, by two reads at least and more than twice the next."""
    whole = [l for l in reads if NUMBERISH.match(l.text.strip()) or "." in (digits_of(l.text) or "")]
    if not whole:
        return None
    widest = max(_box(l)[2] for l in whole)
    votes = Counter(d for d in (digits_of(l.text) for l in whole if _box(l)[2] >= 0.75 * widest) if d)
    if not votes:
        return None
    ranked = votes.most_common(2)
    top, n = ranked[0]
    if len(votes) > 1 and not (n >= 2 and n > 2 * ranked[1][1]):
        return None
    value = round(float(top) * 1000)
    return value if LEAST_DAMAGE <= value <= MOST_DAMAGE else None


def _damage(columns: list[list[dict]], numbers: list[dict]) -> None:
    """Gives each row its two numbers: damage dealt above damage taken. The numbers of every row stand at one distance
    from its K/D/A, above it on some screens and below on others; the distance that gives the most rows exactly two
    numbers is the screen's. A row with more or fewer numbers there gets none."""
    spans = []
    for column in columns:
        xs = [r["line"].box[0] for r in column] + [r["line"].box[0] + r["line"].box[2] for r in column]
        spans.append((min(xs), max(xs)) if xs else None)

    def gap(n, span):
        if span is None:
            return 1e9
        return max(span[0] - n["right"], n["x"] - span[1], 0)

    by_column = [[] for _ in columns]
    for n in numbers:
        gaps = [gap(n, s) for s in spans]
        if min(gaps) < NUMBER_REACH:
            by_column[gaps.index(min(gaps))].append(n)
    for column, found in zip(columns, by_column):
        if len(column) < 2:
            continue
        pitch = statistics.median(b["cy"] - a["cy"] for a, b in zip(column, column[1:]))
        kept = sorted((n for n in found if column[0]["cy"] - pitch < n["cy"] < column[-1]["cy"] + pitch),
                      key=lambda n: n["cy"])
        shifts = [(a["cy"] + b["cy"]) / 2 - r["cy"] for a, b in zip(kept, kept[1:]) if b["cy"] - a["cy"] < 0.6 * pitch
                  for r in column]
        shifts = [s for s in shifts if abs(s) < pitch]
        if not shifts:
            continue

        middle = statistics.median((n["x"] + n["right"]) / 2 for n in kept) if kept else 0

        def numbers_at(r, shift):
            """The row's two numbers at the distance: of more, the two nearest across to where the column's numbers
            stand, one above the other."""
            near = [n for n in kept if abs(n["cy"] - r["cy"] - shift) < 0.45 * pitch]
            if len(near) > 2:
                near = sorted(near, key=lambda n: abs((n["x"] + n["right"]) / 2 - middle))[:2]
            if len(near) == 2 and abs(near[0]["cy"] - near[1]["cy"]) > 0.1 * pitch:
                return sorted(near, key=lambda n: n["cy"])
            return None

        def fits(shift):
            rows, off = 0, 0.0
            for r in column:
                two = numbers_at(r, shift)
                if two:
                    rows, off = rows + 1, off + abs((two[0]["cy"] + two[1]["cy"]) / 2 - r["cy"] - shift)
            return rows, -off

        shift = max(shifts, key=fits)
        for r in column:
            two = numbers_at(r, shift)
            if two:
                r["dealt"], r["taken"] = two
            else:
                r.setdefault("unsure", []).append("place")
    _bar_check(columns)


def _bar_check(columns: list[list[dict]]) -> None:
    """Where the numbers stand at the ends of their bars, a number whose place does not follow its size is dropped."""
    for kind in ("dealt", "taken"):
        for column in columns:
            mine = [r for r in column if kind in r and r[kind]["value"] is not None]
            if len(mine) < 4:
                continue
            # A number stands at the end of its bar by its left edge or by its right edge, as the bar grows.
            fits = []
            for edge in ("x", "right"):
                fit = _line([(r[kind]["value"], r[kind][edge]) for r in mine])
                if fit is not None:
                    fits.append((fit[2], edge, fit))
            if not fits:
                continue
            r2, edge, (slope, base, _) = max(fits, key=lambda f: f[0])
            if r2 < BAR_FIT or abs(slope) < 1e-4:
                continue
            for r in mine:
                if abs(base + slope * r[kind]["value"] - r[kind][edge]) > BAR_OFF:
                    r.setdefault("unsure", []).append(kind)
                    del r[kind]


def _line(points: list[tuple[float, float]]):
    """The line through most of the points, fitted without the worst one: slope, base, how well it fits."""
    best = None
    for skip in [None] + list(range(len(points))):
        use = [p for i, p in enumerate(points) if i != skip]
        xs, ys = [p[0] for p in use], [p[1] for p in use]
        mx, my = statistics.mean(xs), statistics.mean(ys)
        sxx = sum((x - mx) ** 2 for x in xs)
        if sxx == 0:
            continue
        slope = sum((x - mx) * (y - my) for x, y in use) / sxx
        base = my - slope * mx
        syy = sum((y - my) ** 2 for y in ys)
        r2 = 1 - sum((y - base - slope * x) ** 2 for x, y in use) / syy if syy else 0
        if best is None or r2 > best[2]:
            best = (slope, base, r2)
    return best


def read(lines) -> dict | None:
    """What one frame of a stats screen shows, or None when the frame is not one."""
    words = words_of(lines)
    if not ("kda" in words and "gold" in words and len(words) >= 4):
        return read_table(lines)
    left, right, panel = team_rows(lines, words)
    columns = player_rows(lines, words, panel)
    teams = [left, right]
    players = []
    for c, column in enumerate(columns):
        for r in column:
            players.append({"column": c, "name": r["name"].strip(), "kda": r["kda"],
                            "dealt": r["dealt"]["value"] if "dealt" in r else None,
                            "taken": r["taken"]["value"] if "taken" in r else None,
                            "unsure": r.get("unsure", [])})
    # A screen whose damage mostly cannot be read is drawn in a type the reader misreads (the slanted figures of
    # Vietnamese league of spring 2026 read 112k as 12k): what it did read is not trusted either.
    read_ = sum((p["dealt"] is not None) + (p["taken"] is not None) for p in players)
    if players and read_ < DAMAGE_READ * 2 * len(players):
        for p in players:
            p["dealt"] = p["taken"] = None
            p["unsure"].append("screen")
    # The left column of players is the team on the left of the words, unless their sums say otherwise.
    if not _adds_up(players, 0, left) and _adds_up(players, 0, right):
        teams = [right, left]
    return {"teams": teams, "players": players, "words": sorted(words), "layout": NAME, "shows": KEYS}


def _adds_up(players: list[dict], column: int, team: dict) -> bool:
    kdas = [p["kda"] for p in players if p["column"] == column]
    return len(kdas) == 5 and team.get("kda") is not None and tuple(map(sum, zip(*kdas))) == tuple(team["kda"])


def is_banner(lines) -> bool:
    """Whether the lines show the banner of a table: VICTORY and DEFEAT side by side."""
    found = {w for l in lines for w in BANNER if SequenceMatcher(None, folded(l.text), w).ratio() >= WORD_SCORE}
    return found == set(BANNER)


def kda_gold_of(text: str) -> tuple[tuple[int, int, int, int], str] | None:
    """A player's K/D/A and gold in a line of the first page, and what stands before them: the name, where the reader
    ran the two together. Two of the three slashes at least must be read. No count starts with a zero, so a zero run
    into the next digit ("01/1/7020") is two counts whose slash was lost."""
    text = re.sub(r"(?<![0-9A-Za-z])0(?=[0-9])", "0 ", text)
    for m in KDA_GOLD.finditer(text):
        if (m.group(2), m.group(4), m.group(6)).count("/") >= 2:
            return tuple(int(m.group(i).translate(DIGITS)) for i in (1, 3, 5, 7)), text[:m.start()].strip()
    return None


def whole_of(text: str) -> int | None:
    """A number written in full on the second page, read with three digits at least."""
    m = WHOLE.match(text.strip())
    if not m or sum(ch.isdigit() for ch in m.group(1)) < 3:
        return None
    value = int(m.group(1).translate(DIGITS))
    return value if 1000 <= value <= MOST_DAMAGE else None


def _two_columns(reads: list[dict]) -> list[list[dict]] | None:
    """The reads of both columns of the table, or None when the reads do not stand in two."""
    columns = _columns(reads)
    if not all(columns) or min(r["x"] for r in columns[1]) - max(r["x"] for r in columns[0]) < TABLE_GAP:
        return None
    return columns


def _slots(reads: list[dict]) -> list[float] | None:
    """The heights of the five rows, from the reads of both columns; None unless five rows stand out. A height read
    once only is a number off the table (the year under it)."""
    rows: list[list[float]] = []
    for cy in sorted(r["cy"] for r in reads):
        if rows and cy - rows[-1][-1] < ROW_REACH:
            rows[-1].append(cy)
        else:
            rows.append([cy])
    rows = [r for r in rows if len(r) > 1]
    return [statistics.median(r) for r in rows] if len(rows) == 5 else None


def _voted(values: list):
    """The value the reads of one place agree on: two reads at least, and more than give any other value. The frame is
    read whole and in tiles, so a number shows in two reads or more."""
    ranked = Counter(values).most_common(2)
    if not ranked or ranked[0][1] < 2 or len(ranked) > 1 and ranked[0][1] == ranked[1][1]:
        return None
    return ranked[0][0]


def _name_of(lines, cy: tuple[float, float], x: tuple[float, float], more: list[str] = ()) -> str:
    """A row's name: the text most reads give between those heights and lefts, without numbers."""
    names = [l.text.strip() for l in lines if cy[0] <= _cy(l) <= cy[1] and x[0] <= _box(l)[0] <= x[1]
             and len(folded(l.text)) >= 3 and not kda_gold_of(l.text) and not re.search(r"[0-9]{2}|%", l.text)]
    names += [n for n in more if len(folded(n)) >= 3]
    if not names:
        return ""
    count = Counter(names)
    return max(count, key=lambda n: (count[n], len(folded(n)), "." in n))


def _kda_page(lines) -> list[list[dict]] | None:
    """The rows of the first page, each with its K/D/A, gold and name, or None when the lines are not that page."""
    reads = []
    for l in lines:
        found = kda_gold_of(l.text)
        if found:
            x, _, w, _ = _box(l)
            reads.append({"value": found[0], "name": found[1], "x": x + w / 2, "left": x, "cy": _cy(l)})
    columns = _two_columns(reads)
    if columns is None:
        return None
    kept = []
    for column in columns:
        named = [r for r in column if len(folded(r["name"])) >= 2]
        bare = [r for r in column if len(folded(r["name"])) < 2]
        if not bare:
            return None
        start = statistics.median(r["left"] for r in bare)
        kept.append((start, named + [r for r in bare if -ROW_BEFORE <= r["left"] - start <= ROW_START]))
    slots = _slots([r for _, column in kept for r in column])
    if slots is None:
        return None
    out = []
    for start, column in kept:
        rows = []
        for cy in slots:
            mine = [r for r in column if abs(r["cy"] - cy) < ROW_REACH]
            value = _voted([r["value"] for r in mine])
            name = _name_of(lines, (cy - ROW_REACH, cy + ROW_REACH), (start - NAME_LEFT, start - 60),
                            [r["name"] for r in mine])
            rows.append({"kda": value[:3] if value else None, "gold": value[3] if value else None, "name": name})
        out.append(rows)
    return out


def _damage_page(lines) -> list[list[dict]] | None:
    """The rows of the second page, each with the damage dealt and taken and its name, or None when the lines are not
    that page. Of each column's two columns of numbers in full, the left one is the damage dealt."""
    reads = []
    for l in lines:
        value = whole_of(l.text)
        if value is not None:
            x, _, w, _ = _box(l)
            reads.append({"value": value, "x": x + w / 2, "left": x, "cy": _cy(l)})
    columns = _two_columns(reads)
    if columns is None:
        return None
    slots = _slots(reads)
    if slots is None:
        return None
    out = []
    for column in columns:
        groups: list[list[dict]] = []
        for r in sorted(column, key=lambda r: r["x"]):
            if groups and r["x"] - groups[-1][-1]["x"] < NUMBER_GAP:
                groups[-1].append(r)
            else:
                groups.append([r])
        groups = sorted(sorted(groups, key=len, reverse=True)[:2], key=lambda g: g[0]["x"])
        if len(groups) < 2 or any(len({round(r["cy"] / ROW_REACH) for r in g}) < 3 for g in groups):
            return None
        start = statistics.median(r["left"] for r in groups[0])
        rows = []
        for cy in slots:
            dealt, taken = (_voted([r["value"] for r in g if abs(r["cy"] - cy) < ROW_REACH]) for g in groups)
            name = _name_of(lines, (cy - NAME_ABOVE, cy - ROW_REACH / 2), (start - 40, start + 60))
            rows.append({"dealt": dealt, "taken": taken, "name": name})
        out.append(rows)
    return out


def read_table(lines) -> dict | None:
    """What one frame of a table shows, or None when it is not one: the first page gives K/D/A and gold, the second
    damage."""
    if not is_banner(lines):
        return None
    columns, shows = _kda_page(lines), ("kda", "gold")
    if columns is None:
        columns, shows = _damage_page(lines), ("dealt", "taken")
    if columns is None:
        return None
    players = []
    for c, rows in enumerate(columns):
        for r in rows:
            players.append({"column": c, "name": r["name"], "kda": r.get("kda"), "gold": r.get("gold"),
                            "dealt": r.get("dealt"), "taken": r.get("taken"), "unsure": []})
    return {"teams": [{}, {}], "players": players, "words": [], "layout": TABLE, "shows": shows}


class Screen:
    """The frames of one game's stats screen, read one by one and settled together. A table shows its numbers on two
    pages, each settled over the frames of its page."""

    def __init__(self, people: dict[str, list[dict]], seated: dict[str, list[str]] | None = None):
        """people: the players of each side's team; seated: the players the game seats on each side, by id."""
        self.people = people
        self.seated = seated or {}
        self.frames: list[dict] = []

    def add(self, reading: dict) -> None:
        """Keeps a frame's reading; one of another layout than the first frame's is left out."""
        if self.frames and reading.get("layout", NAME) != self.frames[0].get("layout", NAME):
            return
        self.frames.append(reading)

    def whole(self) -> bool:
        """Whether the frames read show the K/D/A and the damage: every page of a table."""
        return {"kda", "dealt"} <= {k for f in self.frames for k in f.get("shows", KEYS)}

    def _side_of(self, names: list[str]) -> tuple[str | None, list]:
        """The side whose players the names are, and the player of each name; a player named twice is no one's."""
        best, matched = None, []
        for side, people in self.people.items():
            found = [observer_panel.player_of(n, people)[0] if n else None for n in names]
            ids = Counter(p["id"] for p in found if p)
            found = [p if p and ids[p["id"]] == 1 else None for p in found]
            if sum(1 for f in found if f) > sum(1 for f in matched if f):
                best, matched = side, found
        return (best, matched) if sum(1 for f in matched if f) >= 3 else (None, matched)

    def result(self) -> dict:
        """Each side's numbers and its players', settled over the frames. A team's K/D/A must mirror the other team's
        (one's kills are the other's deaths) and its players' must add up to it, or they are left out."""
        unsure = Counter()
        if not self.frames:
            return {"sides": {}, "players": [], "unsure": {}, "layout": NAME}
        layout = self.frames[0].get("layout", NAME)
        teams = [self._team(c) for c in (0, 1)]
        rows_of = [self._rows(c) for c in (0, 1)]
        if layout == TABLE:
            # A table has no team rows: a team's K/D/A is its five players' sum.
            for team, rows in zip(teams, rows_of):
                if len(rows) == 5 and all(r["kda"] for r in rows):
                    team["kda"] = tuple(map(sum, zip(*[r["kda"] for r in rows])))
        a, b = (t.get("kda") for t in teams)
        if not (a and b and a[0] == b[1] and b[0] == a[1]):
            for t in teams:
                if t.pop("kda", None):
                    unsure["teamKda"] += 1
        columns = []
        for c in (0, 1):
            rows = rows_of[c]
            side, matched = self._side_of([r["name"] for r in rows])
            # One name not read well: the one seated player the other names leave is the one it names.
            left = [i for i in self.seated.get(side) or [] if i not in {p["id"] for p in matched if p}]
            if side and len(rows) == 5 and matched.count(None) == 1 and len(left) == 1:
                matched[matched.index(None)] = {"id": left[0]}
            columns.append([rows, side, matched])
        # A team whose names were not found (no roster) is the other side of the one that was, for its numbers.
        named = [col[1] for col in columns if col[1]]
        others = sorted(set(self.people) | set(self.seated) | {"BLUE", "RED"})
        if len(named) == 1 and len(others) == 2:
            for col in columns:
                if col[1] is None:
                    col[1], col[2] = next(o for o in others if o != named[0]), [None] * len(col[0])
                    unsure["side"] += 1
        sides, players = {}, []
        for c, (rows, side, matched) in enumerate(columns):
            if side is None or side in sides:
                unsure["side"] += 1
                continue
            team = teams[c]
            if len(rows) == 5 and team.get("kda") is not None:
                _mend_kda(rows, tuple(team["kda"]))
            sums = tuple(map(sum, zip(*[r["kda"] for r in rows]))) if rows and all(r["kda"] for r in rows) else None
            kda_ok = len(rows) == 5 and team.get("kda") is not None and sums == tuple(team["kda"])
            if not kda_ok:
                unsure["kda"] += 1
            kda = team.get("kda") or (None, None, None)
            sides[side] = {"kills": kda[0], "deaths": kda[1], "assists": kda[2], "gold": team.get("gold"),
                           "towers": team.get("towers"), "dragons": team.get("dragons"),
                           "slayers": team.get("slayers"), "bosses": team.get("bosses")}
            for r, player in zip(rows, matched):
                if player is None:
                    unsure["name"] += 1
                    continue
                stats = {"kills": None, "deaths": None, "assists": None, "gold": r["gold"],
                         "damageDealt": r["dealt"], "damageTaken": r["taken"]}
                if kda_ok:
                    stats.update(kills=r["kda"][0], deaths=r["kda"][1], assists=r["kda"][2])
                unsure["damage"] += (r["dealt"] is None) + (r["taken"] is None)
                players.append({"side": side, "playerId": player["id"], "name": r["name"], **stats})
        return {"sides": sides, "players": players, "unsure": dict(unsure), "layout": layout}

    def _team(self, c: int) -> dict:
        out = {}
        for key in WORDS:
            # Towers and objectives stand on every frame that shows team rows; only a page's own fields vary.
            value = _settled([f["teams"][c].get(key) for f in self.frames
                              if key not in KEYS or key in f.get("shows", KEYS)])
            if value is not None:
                out[key] = value
        return out

    def _rows(self, c: int) -> list[dict]:
        """The column's five rows, each field the value the frames settle on for that row."""
        per_frame = [(f.get("shows", KEYS), [p for p in f["players"] if p["column"] == c]) for f in self.frames]
        per_frame = [(shows, rows) for shows, rows in per_frame if len(rows) == 5]
        if not per_frame:
            return []
        table = self.frames[0].get("layout", NAME) == TABLE
        out = []
        for i in range(5):
            row = {key: _settled([rows[i].get(key) for shows, rows in per_frame if key in shows], table)
                   for key in KEYS}
            row["kdaSeen"] = {tuple(rows[i]["kda"]) for _, rows in per_frame if rows[i]["kda"]}
            names = Counter(rows[i]["name"] for _, rows in per_frame if rows[i]["name"])
            row["name"] = names.most_common(1)[0][0] if names else ""
            out.append(row)
        return out


def _mend_kda(rows: list[dict], team: tuple) -> None:
    """When the rows' K/D/A do not add up to the team's, the one row whose other reading (in some frame) makes them
    add up takes it; nothing changes when no such reading, or more than one, does."""
    def adds_up(kdas) -> bool:
        return all(kdas) and tuple(map(sum, zip(*kdas))) == team

    if adds_up([r["kda"] for r in rows]):
        return
    fixes = []
    for i, r in enumerate(rows):
        for other in r.get("kdaSeen") or ():
            if other != r["kda"] and adds_up([other if j == i else x["kda"] for j, x in enumerate(rows)]):
                fixes.append((i, other))
    if len(fixes) == 1:
        i, other = fixes[0]
        rows[i]["kda"] = other


def _settled(values: list, read_only: bool = False):
    """The value the frames agree on: read by more than half the frames that read one, and by two at least when more
    than one frame was read (read_only: when more than one frame read one)."""
    votes = Counter(_hashable(v) for v in values if v is not None)
    if not votes:
        return None
    value, n = votes.most_common(1)[0]
    frames = sum(votes.values()) if read_only else len(values)
    if n * 2 <= sum(votes.values()) or (frames > 1 and n < 2):
        return None
    return value


def _hashable(value):
    return tuple(value) if isinstance(value, list) else value
