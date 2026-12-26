"""The names of the game, its teams and tournaments, and those a person added: what the recogniser listens for, what
Claude spells them by, and what the game calls them in another language."""

import json
import re
from collections.abc import Iterator
from dataclasses import dataclass, field
from functools import cache
from pathlib import Path

from .config import home

KINDS = {
    "own": "Names of this channel",
    "hero": "Heroes",
    "team": "Teams",
    "event": "Tournaments",
    "item": "Items",
    "spell": "Spells",
    "enchantment": "Enchantments",
    "term": "Words of the game",
}
WORD = r"\w+"
LISTENED_FOR = ("own", "hero", "team", "event", "item", "spell")
"""Kinds whose names a recogniser misses. The others are plain Vietnamese words it knows."""


@dataclass(frozen=True)
class Name:
    kind: str
    vi: str
    also: tuple[str, ...] = ()
    """What people call it too: a short name, a nickname, or for a person's own names how the machine heard it."""
    abroad: dict[str, str] = field(default_factory=dict, hash=False)
    players: tuple[str, ...] = ()
    """Of a team in 2026. They are often said with it, and too much like plain words to be listened for."""

    @property
    def called(self) -> tuple[str, ...]:
        return (self.vi, *self.also)


@cache
def of_the_game() -> tuple[Name, ...]:
    entries = json.loads(Path(__file__).with_name("names.json").read_text(encoding="utf-8"))
    return tuple(
        Name(
            entry["kind"],
            entry["vi"],
            tuple(entry.get("also", ())),
            {language: entry[language] for language in ("en", "th", "id", "zh") if language in entry},
            tuple(entry.get("players", ())),
        )
        for entry in entries
    )


def own_file() -> Path:
    return home() / "names.txt"


def own_text() -> str:
    file = own_file()
    return file.read_text(encoding="utf-8-sig").strip() if file.is_file() else ""


def keep_own(text: str) -> None:
    file = own_file()
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text(text.strip(), encoding="utf-8")


def own() -> list[Name]:
    """One name a line, and after a colon how it comes out wrong: `FPT: em p, ép pê`."""
    names = []
    for line in own_text().splitlines():
        name, _, heard = line.partition(":")
        if name.strip():
            names.append(Name("own", name.strip(), tuple(part.strip() for part in heard.split(",") if part.strip())))
    return names


def known() -> list[Name]:
    return [*own(), *of_the_game()]


def listened_for() -> list[str]:
    """Names in capitals without marks, as the recogniser writes. A short name is also listened for letter by letter."""
    found: dict[str, None] = {}
    for name in known():
        if name.kind not in LISTENED_FOR:
            continue
        # How an own name was misheard is no help in hearing it.
        for called in (name.vi,) if name.kind == "own" else name.called:
            words = " ".join(re.sub(r"[^\w\s]|_", " ", called).split()).upper()
            if re.search(r"\d", words):
                continue
            if len(words) > 2:
                found[words] = None
            if called.isupper() and called.isalpha() and len(called) <= 4:
                found[" ".join(called)] = None
    return list(found)


def sheet() -> str:
    """All names, a kind a line, for the question in which Claude writes down what was said."""
    lines = []
    for kind, title in KINDS.items():
        shown = [_with_more(name) for name in known() if name.kind == kind]
        if shown:
            lines.append(f"{title}: {'; '.join(shown)}")
    return "\n".join(lines)


def _with_more(name: Name) -> str:
    also = ", ".join(name.also)
    if name.kind == "own":
        also = also and f"heard as {also}"
    more = [also, f"plays: {', '.join(name.players)}" if name.players else ""]
    return f"{name.vi} ({'; '.join(part for part in more if part)})" if any(more) else name.vi


def abroad(text: str, language: str) -> dict[str, str]:
    """What the names in a text are called in a language. A name without another one there keeps its own."""
    return dict(_found(text, language))


def _plain(text: str) -> str:
    return f" {' '.join(re.findall(WORD, text.lower()))} "


def _found(text: str, language: str) -> Iterator[tuple[str, str]]:
    plain = _plain(text)
    for name in known():
        for called in (name.vi,) if name.kind == "own" else name.called:
            if _plain(called) in plain:
                # A team is called by the name that was said, a nickname by the name of who it stands for.
                same = called if name.kind in ("own", "team", "event") else name.vi
                yield called, name.abroad.get(language, name.abroad.get("en", same))
