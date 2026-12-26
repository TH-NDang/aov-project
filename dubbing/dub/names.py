"""The names of the game, its teams and tournaments, and those a person added: what the recogniser listens for, what
Claude spells them by, and what the game calls them in another language."""

import json
import re
from collections.abc import Iterator
from dataclasses import dataclass, field
from functools import cache
from pathlib import Path

from .config import LANGUAGES, UNSPACED, home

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
SAID_AS_IS = ("own", "team", "event")
"""Kinds that are called the same in every country, by the name that was said."""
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

    def there(self, language: str) -> str:
        """What it is called in a language; one without a name of its own there has the English one."""
        return self.vi if language == "vi" else self.abroad.get(language, self.abroad.get("en", self.vi))

    def called(self, spoken: str) -> tuple[str, ...]:
        """All it may be called by someone who speaks a language."""
        if self.kind == "own":
            return (self.vi,)
        if spoken == "vi" or self.kind in SAID_AS_IS:
            return (self.vi, *self.also)
        return tuple(dict.fromkeys((self.there(spoken), self.there("en"))))


@cache
def of_the_game() -> tuple[Name, ...]:
    entries = json.loads(Path(__file__).with_name("names.json").read_text(encoding="utf-8"))
    return tuple(
        Name(
            entry["kind"],
            entry["vi"],
            tuple(entry.get("also", ())),
            {language: entry[language] for language in LANGUAGES if language != "vi" and language in entry},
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
        for called in name.called("vi"):
            words = " ".join(re.sub(r"[^\w\s]|_", " ", called).split()).upper()
            if re.search(r"\d", words):
                continue
            if len(words) > 2:
                found[words] = None
            if called.isupper() and called.isalpha() and len(called) <= 4:
                found[" ".join(called)] = None
    return list(found)


def sheet(spoken: str) -> str:
    """All names, a kind a line, for the question in which Claude writes down what was said."""
    lines = []
    for kind, title in KINDS.items():
        shown = [_with_more(name, spoken) for name in known() if name.kind == kind]
        if shown:
            lines.append(f"{title}: {'; '.join(shown)}")
    return "\n".join(lines)


def _with_more(name: Name, spoken: str) -> str:
    called = name.there(spoken)
    also = ", ".join(name.also if spoken == "vi" or name.kind in SAID_AS_IS else name.called(spoken)[1:])
    if name.kind == "own":
        also = also and f"heard as {also}"
    more = [also, f"plays: {', '.join(name.players)}" if name.players else ""]
    return f"{called} ({'; '.join(part for part in more if part)})" if any(more) else called


def abroad(text: str, spoken: str, language: str) -> dict[str, str]:
    """What the names in a text are called in another language. A name without one there keeps its own."""
    return dict(_found(text, spoken, language))


def _plain(text: str) -> str:
    return f" {' '.join(re.findall(WORD, text.lower()))} "


def _found(text: str, spoken: str, language: str) -> Iterator[tuple[str, str]]:
    plain, lower = _plain(text), text.lower()
    for name in known():
        for called in name.called(spoken):
            # Without spaces between the words a name can only be looked for as it is written.
            if called.lower() in lower if spoken in UNSPACED else _plain(called) in plain:
                # A team is called by the name that was said, a nickname by the name of who it stands for.
                same = name.kind in SAID_AS_IS and language not in name.abroad
                yield called, called if same else name.there(language)
