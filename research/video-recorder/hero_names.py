"""Heroes that a game's record names without an id, as games imported from Liquipedia do, resolved to catalogue heroes.

A name matches a hero's name or code with accents, case, spacing and apostrophe style folded (as Admin's name-key.ts
does), then with every separator dropped ("Lu Bu" meets "lu-bu"). The names some imports use where the catalogue
names the hero otherwise come from Admin's imported-hero-names.ts, and the former names of renamed or replaced heroes
(The Joker, Batman) from the heroes' history.
"""
from __future__ import annotations

import copy
import re
import unicodedata

APOSTROPHES = re.compile("[‘’‛ʼ`´]")

# Admin's IMPORTED_HERO_CODES: an imported name and the catalogue code of its hero.
IMPORTED = {"ming shiyin": "ming", "flowborn mage": "flowborn-mage", "payna": "helen", "peura": "helen",
            "sikong zhen": "bolt-baron", "doria": "dolia"}


def key(value: str) -> str:
    text = unicodedata.normalize("NFD", value)
    text = "".join(c for c in text if not unicodedata.combining(c)).replace("đ", "d").replace("Đ", "D")
    return " ".join(APOSTROPHES.sub("'", text).split()).lower()


def compact(value: str) -> str:
    return re.sub("[^a-z0-9]", "", key(value))


class Names:
    def __init__(self, heroes: list[dict]):
        """heroes: catalogue entries {id, name, code, former: [names]}."""
        self.exact: dict[str, str] = {}
        self.loose: dict[str, str] = {}
        by_code = {h["code"]: h["id"] for h in heroes if h.get("code")}
        named = [(n, h["id"]) for h in heroes for n in (h.get("name"), h.get("code"), *(h.get("former") or [])) if n]
        named += [(name, by_code[code]) for name, code in IMPORTED.items() if code in by_code]
        for name, hero in named:
            self.exact.setdefault(key(name), hero)
            self.loose.setdefault(compact(name), hero)

    def id_of(self, selection: dict | None) -> str | None:
        """The catalogue hero of a selection: its id, else the hero its name resolves to."""
        if not selection:
            return None
        if selection.get("id"):
            return selection["id"]
        name = selection.get("name") or ""
        return (self.exact.get(key(name)) or self.loose.get(compact(name))) if name.strip() else None

    def resolved(self, content: dict) -> dict:
        """A copy of a game's content whose bans and participant heroes all carry an id where one resolves, for
        reading against the catalogue. The game's own record keeps its selections as they are."""
        c = copy.deepcopy(content)
        for side in c.get("sides") or []:
            side["bans"] = [dict(b, id=self.id_of(b)) if b else b for b in side.get("bans") or []]
            for p in side.get("participants") or []:
                if p.get("hero"):
                    p["hero"] = dict(p["hero"], id=self.id_of(p["hero"]))
        return c

    def selection_in(self, content: dict, side: str, hero_id: str) -> dict | None:
        """The record's own selection of a hero on one side (a ban or a pick), so that a read hero is written as the
        record names it: by id, or by the name alone where the record has no id."""
        for s in content.get("sides") or []:
            if s.get("side") != side:
                continue
            for selection in [*(s.get("bans") or []), *((p.get("hero") or {}) for p in s.get("participants") or [])]:
                if selection and self.id_of(selection) == hero_id:
                    return selection
        return None
