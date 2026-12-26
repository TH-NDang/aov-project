"""Vietnamese text as it is said: numbers and short names in words, then every word in the sounds VieNeu-TTS learned.

The sounds come from the word list of SEA-G2P, and the way to choose between a Vietnamese and an English word is that
of SEA-G2P too (Apache 2.0, github.com/pnnbao97/sea-g2p). Its own library is not signed, so Windows refuses it."""

import mmap
import re
from collections.abc import Iterator
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

DIGITS = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"]
LETTERS = {
    "A": "a", "B": "bê", "C": "xê", "D": "đê", "Đ": "đê", "E": "e", "F": "ép", "G": "gờ", "H": "hát", "I": "i",
    "J": "gi", "K": "ca", "L": "lờ", "M": "mờ", "N": "nờ", "O": "ô", "P": "pê", "Q": "quy", "R": "rờ", "S": "ét",
    "T": "tê", "U": "u", "V": "vê", "W": "vê kép", "X": "ích", "Y": "y", "Z": "dét",
}  # fmt: skip
SIGNS = {"&": "và", "+": "cộng", "%": "phần trăm", "=": "bằng", "/": "trên"}
SHORT = {
    "Q&A": "kiu en ây",
    "AIC": "ây ai xi",
    "APL": "ây pi eo",
    "AWC": "ây đắp liu xi",
    "AOG": "ây âu gi",
    "MVP": "em vi pi",
    "VIP": "víp",
    "OK": "ô kê",
}
"""Short names that players say as in English, or as a word. The others are said in Vietnamese letters."""


def spoken(text: str) -> str:
    """A line the way it is written in subtitles, turned into what is said: "AIC 2026", "chiêu 3-2", "40%"."""
    text = re.sub(rf"\b({'|'.join(SHORT)})\b", lambda found: SHORT[found[0]], text)
    text = re.sub(r"\b[xX](\d+)\b", r"nhân \1", text)
    text = re.sub(r"\b(\d+)([A-ZĐ]+)\b", r"\1 \2", text)
    text = re.sub(r"\b([A-ZĐ]+)(\d*)\b", _letters, text)
    text = re.sub(r"\b(\d{1,2}):(\d{2})\b", lambda f: f"{_number(f[1])} phút {_number(f[2].lstrip('0') or '0')}", text)
    text = re.sub(r"\b\d{1,3}(?:\.\d{3})+\b", lambda found: found[0].replace(".", ""), text)
    text = re.sub(r"\b(\d+)([.,])(\d+)\b", _broken, text)
    # A score or a run of abilities is only said number by number; "10-15" is from ten to fifteen.
    text = re.sub(r"\b(\d+)\s*[-–]\s*(\d+)\b", _pair, text)
    text = re.sub(r"\b20(\d)(\d)\b", lambda found: f"hai không {DIGITS[int(found[1])]} {DIGITS[int(found[2])]}", text)
    text = re.sub(r"(\d)([^\W\d_])", r"\1 \2", text)
    text = re.sub(r"\b(\d+) s\b", r"\1 giây", text)
    text = re.sub(r"\d+", lambda found: f" {_number(found[0])} ", text)
    text = re.sub(r"[&+%=/]", lambda found: f" {SIGNS[found[0]]} ", text)
    return re.sub(r"\s+([,.!?])", r"\1", " ".join(text.split()))


def _letters(found: re.Match) -> str:
    """Letters nobody could say as a word are said one by one: "FPT", "BO7", "S4"."""
    letters, digits = found.groups()
    if re.search("[AEIOUY]", letters) and not (digits and len(letters) < 3):
        return f"{letters} {digits}".strip()
    return f"{' '.join(LETTERS[letter] for letter in letters)} {digits}".strip()


def _broken(found: re.Match) -> str:
    said = _number(found[3]) if len(found[3]) < 3 and found[3][0] != "0" else " ".join(DIGITS[int(d)] for d in found[3])
    return f"{_number(found[1])} {'phẩy' if found[2] == ',' else 'chấm'} {said}"


def _pair(found: re.Match) -> str:
    first, second = int(found[1]), int(found[2])
    return f"{first} {'đến ' if first < second and second >= 10 else ''}{second}"


def _number(digits: str) -> str:
    """A number in words, up to the thousands of millions; a longer one, or one that begins with 0, digit by digit."""
    if len(digits) > 12 or (len(digits) > 1 and digits[0] == "0"):
        return " ".join(DIGITS[int(digit)] for digit in digits)
    if int(digits) == 0:
        return DIGITS[0]
    groups = [int(group) for group in f"{int(digits):,}".split(",")]
    said = []
    for place, group in zip(("tỷ", "triệu", "nghìn", "")[-len(groups) :], groups, strict=True):
        if group:
            said += [_hundreds(group, full=bool(said)), place]
    return " ".join(part for part in said if part)


def _hundreds(number: int, full: bool) -> str:
    hundreds, tens, ones = number // 100, number // 10 % 10, number % 10
    said = [DIGITS[hundreds], "trăm"] if hundreds or full else []
    if tens:
        said += ["mười"] if tens == 1 else [DIGITS[tens], "mươi"]
    elif ones and said:
        said.append("linh")
    if ones:
        after_ten = {1: "mốt" if tens > 1 else "một", 5: "lăm", 4: "tư" if tens > 1 else "bốn"} if tens else {}
        said.append(after_ten.get(ones, DIGITS[ones]))
    return " ".join(said)


WORD = re.compile(r"(\w+(?:'\w+)*)|([^\w\s])")
MARKS = {",": ",", ".": ".", "!": "!", "?": "?", ";": ",", ":": ",", "…": "."}
VOWELS = frozenset("aeiouyàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ")
ONLY_VIETNAMESE = VOWELS - frozenset("aeiouy") | {"đ"}
SPELLED = 4
"""What it costs, besides its length, to say a part of an unknown word letter by letter."""


@dataclass
class _Token:
    word: str
    language: str
    """vi, en, both, or empty for a mark."""
    vi: str | None = None
    en: str | None = None


class Sounds:
    """The word list in the source package of SEA-G2P, read where it lies: it has more than a million words."""

    def __init__(self, package: Path):
        with (package / "python/sea_g2p/sea_g2p.bin").open("rb") as opened:
            self._file = mmap.mmap(opened.fileno(), 0, access=mmap.ACCESS_READ)
        if self._file[:4] != b"SEAP":
            raise ValueError(f"no list of words in {package}")
        common = (package / "src/lang/en/top_words.rs").read_text(encoding="utf-8")
        self._common = frozenset(re.findall(r'"([a-z]+)"', common))
        self._one, self._both = self._int(12), self._int(16)
        self._offsets, self._one_at, self._both_at = self._int(20), self._int(24), self._int(28)
        self._text = 48 if self._int(4) >= 2 else 32
        self.of = lru_cache(20_000)(self._of)

    def _int(self, at: int) -> int:
        return int.from_bytes(self._file[at : at + 4], "little")

    def _string(self, number: int) -> bytes:
        at = self._text + self._int(self._offsets + number * 4)
        return self._file[at : self._file.find(b"\0", at)]

    def _found(self, word: bytes, table: int, count: int, width: int) -> list[str]:
        low, high = 0, count
        while low < high:
            middle = (low + high) // 2
            row = table + middle * width
            here = self._string(self._int(row))
            if here == word:
                return [self._string(self._int(row + at)).decode() for at in range(4, width, 4)]
            low, high = (middle + 1, high) if here < word else (low, middle)
        return []

    def _of(self, word: str) -> tuple[str | None, str | None]:
        """How a word is said in Vietnamese and in English; both where both have it."""
        asked = word.lower().encode()
        if one := self._found(asked, self._one_at, self._one, 8):
            said = one[0].replace("<en>", "").strip()
            return (None, said) if "<en>" in one[0] else (said, None)
        if both := self._found(asked, self._both_at, self._both, 12):
            return both[0].strip() or None, both[1].replace("<en>", "").strip() or None
        return None, None

    def __call__(self, text: str) -> str:
        tokens = [self._token(word, mark) for word, mark in WORD.findall(text.replace("’", "'").replace("‘", "'"))]
        _choose(tokens)
        said = [self._said(token) for token in tokens]
        line = re.sub(r" ([,.!?])", r"\1", " ".join(part for part in said if part))
        line = re.sub(r"([,.!?])[,.!?]+", r"\1", line).strip(" ,")
        return line if line[-1:] in ".!?" else f"{line}."

    def _token(self, word: str, mark: str) -> _Token:
        if mark:
            return _Token(mark, "")
        vi, en = self.of(word)
        if vi or en:
            return _Token(word, "both" if vi and en else "vi" if vi else "en", vi, en)
        return _Token(word, "vi" if ONLY_VIETNAMESE & set(word.lower()) else "en")

    def _said(self, token: _Token) -> str:
        if not token.language:
            return MARKS.get(token.word, "")
        if token.language == "en" and token.word.lower() == "a":
            return "ɐ"
        known = (token.en or token.vi) if token.language == "en" else (token.vi or token.en)
        return known or self._in_parts(token.word.lower(), token.language)

    def _part(self, part: str, language: str) -> str | None:
        vi, en = self.of(part)
        return (en or vi) if language == "en" else (vi or en)

    def _in_parts(self, word: str, language: str) -> str:
        """An unknown word as the known ones in it, "vinhomes" as "vin homes", and letter by letter where nothing is
        known. Best is what costs least, then has more common English words in it, then the longest end."""
        best: list[tuple[tuple[int, int, tuple[int, ...]], list[str]] | None] = [((0, 0, ()), [])] + [None] * len(word)
        for start in range(len(word)):
            if not best[start]:
                continue
            (cost, common, sizes), before = best[start]
            for end in range(start + 1, len(word) + 1):
                part = word[start:end]
                if not (found := self._priced(part, language)):
                    continue
                price, said = found
                rank = cost + price, common - (part in self._common), (-len(part), *sizes)
                if not best[end] or rank < best[end][0]:
                    best[end] = rank, [*before, said]
        return " ".join(best[-1][1])

    def _priced(self, part: str, language: str) -> tuple[int, str] | None:
        """How a part is said and what it costs: 1 for a word."""
        if VOWELS & set(part) and set(part) - VOWELS and (said := self._part(part, language)):
            strong, weak = said.count("ˈ"), said.count("ˌ")
            # Two strong syllables are letters said one by one, or two words that stuck together.
            return SPELLED + len(part) if strong > 1 or (len(part) <= 4 and strong + weak > 1) else 1, said
        if len(part) <= 3:
            return SPELLED + len(part), "".join(self._part(letter, language) or letter for letter in part)
        return None


def _choose(tokens: list[_Token]) -> None:
    """A word that both languages have goes with the nearest word that only one has, up to the end of its sentence."""
    other = "vi" if any(token.language == "vi" for token in tokens) else "en"
    at = 0
    while at < len(tokens):
        end = at
        while end < len(tokens) and tokens[end].language == "both":
            end += 1
        if end > at:
            left, right = _nearest(reversed(tokens[:at])), _nearest(iter(tokens[end:]))
            if left and right and left[0] == right[0]:
                letters = all(len(token.word) == 1 for token in tokens[at:end])
                chosen = "en" if not letters and "en" in (left[1], right[1]) else right[1]
            else:
                chosen = min(one for one in (left, right, (999, other)) if one)[1]
            for token in tokens[at:end]:
                token.language = chosen
        at = max(end, at + 1)


def _nearest(tokens: Iterator[_Token]) -> tuple[int, str] | None:
    away = 0
    for token in tokens:
        if token.word in tuple(".!?;:()[]{}"):
            return None
        if token.language:
            away += 1
            if token.language != "both":
                return away, token.language
    return None
