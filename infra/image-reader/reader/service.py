"""One reading: a picture and the catalogue things to look for in, what was found out.

A request is JSON:

    {"image": "<base64 of a PNG, JPEG or WebP>",
     "things": [{"kind": "hero", "id": "...", "name": "...", "icons": ["main icon", "skin head", ...],
                 "portrait": "hero portrait"}, ...],
     "text": true}

Kinds are hero, item, enchantment and spell, found by their icons; team, found by its logos (any of its icons) and by
name; and arcana and player, found by name. Names are looked for in the text of the picture only when "text" is true;
"names" gives a thing other names it goes by. The first icon of a thing is the one searched for everywhere; the others (a
hero's skins) only confirm or contest what the search found. A hero's portrait, when given, finds it where a screen
shows it banned: grey, cut square from the portrait. The answer lists what was found with its box in the picture's
pixels. A hero drawn in grey, as a screen draws a ban, is told "grey"; a player is told the "lane" of the lane mark
beside the name.
"""

from __future__ import annotations

import base64
import binascii
import hashlib
import json
import threading
import time
from collections import Counter, OrderedDict

import cv2
import numpy as np

from .icons import GREY, SHAPE_OF_KIND, decode_portrait, portrait_cuts
from .lanes import LaneFinder, pair
from .logos import LogoFinder, decode_logo
from .matcher import Matcher, Template, TemplateSet
from .names import Name, find_names
from .store import IconStore
from .text import TextReader, overlap

ICON_KINDS = set(SHAPE_OF_KIND)
LOGO_KINDS = {"team"}
TEXT_KINDS = {"arcana", "player", "team"}
KINDS = ICON_KINDS | LOGO_KINDS | TEXT_KINDS
# A team's logo shows on its banner and again on every shirt; the best few places are enough to tell where it is.
LOGOS_PER_TEAM = 3
LOGO_SURE = 0.88
MAX_NAMES = 12
MAX_IMAGE_BYTES = 12 * 1024 * 1024
MAX_PIXELS = 40_000_000
MIN_SIDE = 32
MAX_THINGS = 4000
MAX_ICONS_PER_THING = 60
CACHED_SETS = 2


class BadRequest(ValueError):
    """The request cannot be read; the message says why."""


class Reader:
    def __init__(self, store: IconStore, text: TextReader | None, threads: int):
        self.store = store
        self.text = text
        self.threads = threads
        self.lanes = LaneFinder()
        self._sets: OrderedDict[str, tuple[TemplateSet, int]] = OrderedDict()
        self._sets_lock = threading.Lock()

    def read(self, request: dict) -> dict:
        started = time.perf_counter()
        timings: dict[str, float] = {}
        picture = _picture(request.get("image"))
        things = _things(request.get("things"))
        want_text = request.get("text") is True

        templates, missing = self._templates([t for t in things if t["kind"] in ICON_KINDS])
        timings["templates"] = time.perf_counter() - started
        found = []
        if templates is not None:
            mark = time.perf_counter()
            match_timings: dict[str, float] = {}
            for f in Matcher(templates).read(picture, match_timings):
                entry = {"kind": f.kind, "id": f.id, "box": _box(f.box), "score": round(f.score, 3), "sure": f.sure,
                         "alternatives": [{"kind": k, "id": i} for k, i in f.alternatives], "by": "icon"}
                if f.grey:
                    entry["grey"] = True
                found.append(entry)
            timings["icons"] = time.perf_counter() - mark
        teams = [t for t in things if t["kind"] in LOGO_KINDS and t["icons"]]
        if teams:
            mark = time.perf_counter()
            logos, failed = self._logos(teams)
            missing += failed
            shown: Counter[str] = Counter()
            for f in LogoFinder(logos).find(picture):
                shown[f.id] += 1
                if shown[f.id] <= LOGOS_PER_TEAM:
                    found.append({"kind": "team", "id": f.id, "box": _box(f.box), "score": round(f.score, 3),
                                  "sure": f.score >= LOGO_SURE, "alternatives": [], "by": "icon"})
            timings["logos"] = time.perf_counter() - mark
        named = [Name(t["id"], t["kind"], name) for t in things if t["kind"] in TEXT_KINDS
                 for name in dict.fromkeys([t["name"], *t["names"]]) if name]
        if want_text and named and self.text is not None:
            mark = time.perf_counter()
            # Broadcasts write player names upwards along their cards as well.
            lines = self.text.lines(picture, turned=any(name.kind == "player" for name in named))
            # One find per thing and line, whichever of its names fits best.
            entries: dict[tuple[str, str, int], dict] = {}
            for hit in find_names([line.text for line in lines], named):
                line = lines[hit.line]
                key = (hit.name.kind, hit.name.id, hit.line)
                if key in entries and entries[key]["score"] >= hit.score:
                    continue
                entry = {"kind": hit.name.kind, "id": hit.name.id, "box": _box(line.box),
                         "score": round(hit.score, 3), "sure": hit.score >= 0.95 and line.confidence >= 0.8,
                         "alternatives": [], "by": "text", "text": line.text}
                if hit.count is not None and hit.name.kind == "arcana":
                    entry["count"] = hit.count
                entries[key] = entry
            # The picture is read at two sizes, so a name may be read twice in one place: that is one find.
            kept: list[dict] = []
            for entry in sorted(entries.values(), key=lambda e: -e["score"]):
                if not any(k["kind"] == entry["kind"] and k["id"] == entry["id"]
                           and overlap(k["box"], entry["box"]) > 0.5 for k in kept):
                    kept.append(entry)
            timings["text"] = time.perf_counter() - mark
            players = [entry for entry in kept if entry["kind"] == "player"]
            if players:
                mark = time.perf_counter()
                marks = self.lanes.find(picture)
                for entry, index in zip(players, pair([tuple(entry["box"]) for entry in players], marks)):
                    if index is not None:
                        entry["lane"] = marks[index].lane
                timings["lanes"] = time.perf_counter() - mark
            found += kept
        timings["total"] = time.perf_counter() - started
        height, width = picture.shape[:2]
        return {"found": found, "width": width, "height": height, "missingIcons": missing,
                "timings": {k: round(v, 3) for k, v in timings.items()}}

    def _logos(self, teams: list[dict]) -> tuple[list[tuple[str, np.ndarray]], int]:
        """The logos of the teams, and how many could not be read."""
        pictures = self.store.get_many([url for t in teams for url in t["icons"]], decode_logo)
        logos = [(t["id"], pictures[url]) for t in teams for url in t["icons"] if pictures.get(url) is not None]
        return logos, sum(1 for t in teams for url in t["icons"] if pictures.get(url) is None)

    def _templates(self, things: list[dict]) -> tuple[TemplateSet | None, int]:
        """The template set of these things, built once per distinct list; and how many icons could not be read."""
        if not things:
            return None, 0
        listed = [[t["kind"], t["id"], t["icons"], t["portrait"]] for t in things]
        key = hashlib.sha256(json.dumps(listed).encode()).hexdigest()
        with self._sets_lock:
            if key in self._sets:
                self._sets.move_to_end(key)
                return self._sets[key]
        pictures = self.store.get_many([url for t in things for url in t["icons"]])
        portraits = self.store.get_many([t["portrait"] for t in things if t["portrait"]], decode_portrait)
        templates = []
        missing = 0
        for t in things:
            for n, url in enumerate(t["icons"]):
                picture = pictures.get(url)
                if picture is None:
                    missing += 1
                    continue
                templates.append(Template(t["kind"], t["id"], picture, coarse=n == 0))
            if t["portrait"]:
                portrait = portraits.get(t["portrait"])
                if portrait is None:
                    missing += 1
                    continue
                templates += [Template(t["kind"], t["id"], cut, coarse=coarse, shape=GREY, frame=frame)
                              for cut, coarse, frame in portrait_cuts(portrait)]
        built = (TemplateSet(templates, self.threads), missing) if templates else (None, missing)
        # A set with icons that failed is not kept: the next reading tries them again.
        if built[0] is not None and missing == 0:
            with self._sets_lock:
                self._sets[key] = built
                while len(self._sets) > CACHED_SETS:
                    self._sets.popitem(last=False)
        return built


def _picture(value) -> np.ndarray:
    if not isinstance(value, str) or not value:
        raise BadRequest("image must be a base64 string")
    if len(value) > MAX_IMAGE_BYTES * 4 // 3 + 4:
        raise BadRequest("image is too large")
    try:
        data = base64.b64decode(value, validate=True)
    except (binascii.Error, ValueError) as failure:
        raise BadRequest("image is not base64") from failure
    picture = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if picture is None:
        raise BadRequest("image is not a PNG, JPEG or WebP picture")
    height, width = picture.shape[:2]
    if min(height, width) < MIN_SIDE or height * width > MAX_PIXELS:
        raise BadRequest(f"image must be at least {MIN_SIDE} pixels a side and at most {MAX_PIXELS} pixels")
    return picture


def _things(value) -> list[dict]:
    if not isinstance(value, list) or len(value) > MAX_THINGS:
        raise BadRequest(f"things must be a list of at most {MAX_THINGS}")
    things = []
    for entry in value:
        if not isinstance(entry, dict):
            raise BadRequest("every thing must be an object")
        kind, id_, name, icons = entry.get("kind"), entry.get("id"), entry.get("name"), entry.get("icons", [])
        names, portrait = entry.get("names", []), entry.get("portrait")
        if kind not in KINDS:
            raise BadRequest(f"kind must be one of {', '.join(sorted(KINDS))}")
        if not isinstance(id_, str) or not 0 < len(id_) <= 64:
            raise BadRequest("id must be a string of 1 to 64 characters")
        if name is not None and (not isinstance(name, str) or len(name) > 120):
            raise BadRequest("name must be a string of at most 120 characters")
        if (not isinstance(icons, list) or len(icons) > MAX_ICONS_PER_THING
                or not all(isinstance(u, str) and 0 < len(u) <= 1000 for u in icons)):
            raise BadRequest(f"icons must be a list of at most {MAX_ICONS_PER_THING} addresses")
        if (not isinstance(names, list) or len(names) > MAX_NAMES
                or not all(isinstance(n, str) and len(n) <= 120 for n in names)):
            raise BadRequest(f"names must be a list of at most {MAX_NAMES} names of at most 120 characters")
        if portrait is not None and (kind != "hero" or not isinstance(portrait, str) or not 0 < len(portrait) <= 1000):
            raise BadRequest("portrait must be the address of a hero's portrait")
        things.append({"kind": kind, "id": id_, "name": name or "", "names": [n for n in names if n.strip()],
                       "icons": list(dict.fromkeys(icons)), "portrait": portrait or ""})
    return things


def _box(box) -> list[float]:
    return [round(float(v), 1) for v in box]
