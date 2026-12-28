"""Reads games of a video that were never recorded from it: where they start and pause (from the game clock), the
end of their draft with the names on the pick cards, the build path of every player, and from the game's observer
panel who played which hero, with each hero's spell and main emblem.

The heroes and bans of these games are known (Liquipedia), so the draft is read with those 18 heroes only, which is
fast and leaves little to mistake. Only the end of the draft is read: the heroes on the cards and in the ban rows at
the lock, the players on the cards, and the span the draft took on the video. The order of the turns and their seconds
are not read (the owner puts the turns in order by hand); RECORDER_DRAFT=turns reads the whole draft for them.

Writes out/unread/<gameId>.json per game. Usage: python run_unread.py <videoId> [--games=id,id] [--keep]
[--parts=draft,build,panel] (those parts again, keeping the others from the earlier result)
"""

from __future__ import annotations

import datetime
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import paths  # noqa: E402,F401  (puts the image reader on the path)
sys.path.insert(0, HERE)

import cv2  # noqa: E402
import numpy as np  # noqa: E402

import aic  # noqa: E402
import catalog  # noqa: E402
import column_draft  # noqa: E402
import dash  # noqa: E402
import draft  # noqa: E402
import games  # noqa: E402
import hero_names  # noqa: E402
import observer_panel  # noqa: E402
import run_build  # noqa: E402
import scan  # noqa: E402
import ytsource  # noqa: E402
from reader.matcher import Matcher  # noqa: E402
from reader.service import Reader  # noqa: E402
from reader.store import IconStore  # noqa: E402
from reader.text import TextReader  # noqa: E402

OUT = os.path.join(paths.OUT, "unread")
DRAFT_BEFORE = 660
DRAFT_AFTER = 40
# Some broadcasts show the players for minutes between the draft and the game; when the usual window reads little,
# the draft is looked for this far before the start, but never before the game before has ended.
DRAFT_EARLIEST = 1500
# The draft is found on a frame every COARSE seconds, then read on one every FINE seconds from LEAD seconds before the
# first frame showing six heroes (the first bans come before) to TAIL seconds after the last.
COARSE = 20
FINE = 4
LEAD = 120
TAIL = 30
# Reading every turn takes a frame every FINE seconds over the whole draft, about a hundred frames: most of a game's
# reading. Without the turns, a frame every END_FINE seconds is read from END_LEAD seconds before the last coarse frame
# showing the draft: the last pick and the cards put in lane order after it (a minute or more before the draft
# leaves), which tells the lanes of a draft over the player cameras. When those frames show fewer than END_AGREEING
# heroes of the record, the draft ended earlier than the coarse look says: up to END_LOOKS times, END_BACK seconds
# before are read too.
TURNS_READ = os.environ.get("RECORDER_DRAFT") == "turns"
END_LEAD = 96
END_FINE = 6
END_AGREEING = 12
END_LOOKS = 4
END_BACK = 60
# Without the turns, the coarse look goes back from the game this many frames at a time, and stops past the draft.
COARSE_BATCH = 6
# Games before START_FROM_YEAR keep only the lock of their draft, not its start (ADR-059): the coarse look stops at the
# end of the draft instead of crossing it.
START_FROM_YEAR = 2026
# The item board every BUILD_STEP seconds. Games before FULL_BUILD_FROM_YEAR keep only their tier 3 items, which take
# minutes to build, so their board is read half as often; games before BUILDS_FROM_YEAR get no build at all, only their
# draft and player names.
BUILD_STEP = 15
OLD_BUILD_STEP = 30
FULL_BUILD_FROM_YEAR = 2026
BUILDS_FROM_YEAR = 2021
# The observer panel down the screen's edges is read on PANEL_FRAMES moments of play spread over the game, for the
# players of games from PANEL_FROM_YEAR on (broadcasts before show no panel) and, from BUILDS_FROM_YEAR on, for spells
# and main emblems as well.
PANEL_FRAMES = 10
PANEL_FROM_YEAR = 2020
# The broadcast of the 2026 international championship (aic.py) is known by its draft strip, seen on this many frames of
# the coarse look; its loadout screens are then read on a frame every LOADOUT_STEP seconds from the draft to the game,
# at most LOADOUT_FRAMES of each of the two.
AIC_FRAMES = 3
LOADOUT_STEP = 8
LOADOUT_FRAMES = 4
PARTS = {"draft", "build", "panel"}
# Broadcasts up to this year draw the draft in two columns down the picture's edges and write the names
# (column_draft.py): when the heroes' icons find no draft, the columns' text is read on the frames of the coarse look,
# then on one every COLUMN_FINE seconds around those showing it.
COLUMNS_UNTIL_YEAR = 2021
COLUMN_FINE = 5

# Pick cards whose hero the reader did not know, kept as pictures for the owner to name.
FACES = os.path.join(paths.DATA, "faces", "unread")

log = run_build.log


class DraftKit:
    def __init__(self, kit: run_build.Kit):
        self.kit = kit
        self.reader = Reader(IconStore(fetch=catalog.icon_fetch), None, threads=4)
        self.text = TextReader(threads=2)
        self.names = hero_names.Names([t for t in kit.things if t["kind"] == "hero"])
        self._panel = None
        self._columns = None
        self._aic = None

    @property
    def panel(self) -> observer_panel.PanelKit:
        if self._panel is None:
            self._panel = observer_panel.PanelKit(self.kit.things)
        return self._panel

    @property
    def columns(self) -> tuple[column_draft.Heroes, column_draft.BanHeads, list[str]]:
        """What the reader of drafts in two columns needs: the heroes' names, their heads and every hero's id."""
        if self._columns is None:
            heroes = [t for t in self.kit.things if t["kind"] == "hero"]
            self._columns = (column_draft.Heroes(self.names, heroes), column_draft.BanHeads(self.panel.heads),
                             [h["id"] for h in heroes])
        return self._columns

    @property
    def aic(self) -> tuple[aic.Portraits, aic.EmblemKit, aic.ArcanaKit]:
        """What the readers of the AIC 2026 broadcast compare its screens with."""
        if self._aic is None:
            things = self.kit.things
            self._aic = (aic.Portraits(things), aic.EmblemKit(things), aic.ArcanaKit(things))
        return self._aic

    def matcher(self, hero_ids: set[str]) -> Matcher:
        """The heroes' heads as they are now and as they once were (old looks), and their portraits."""
        heroes = [{"kind": "hero", "id": t["id"], "name": t["name"], "icons": t["icons"][:1] + (t.get("old") or []),
                   "portrait": t.get("portrait") or ""} for t in self.kit.things
                  if t["kind"] == "hero" and t["id"] in hero_ids]
        templates, _ = self.reader._templates(heroes)
        return Matcher(templates)


def known_heroes(content: dict) -> set[str]:
    ids = set()
    for side in content.get("sides") or []:
        ids |= {(p.get("hero") or {}).get("id") for p in side.get("participants") or []}
        ids |= {(b or {}).get("id") for b in side.get("bans") or []}
    return {i for i in ids if i}


def unseen_faces(game_id: str, frame, cards: list[dict], content: dict) -> None:
    """Keeps the picture of each pick card the reader found no hero on, for the owner to name, and marks the card with
    it ("face", under the data folder) and, when the team has one card left empty and one hero of its record left
    over, with that hero ("guess")."""
    for side in ("BLUE", "RED"):
        mine = [c for c in cards if c["side"] == side]
        empty = [c for c in mine if not c.get("hero")]
        left = [h for h in draft.pool_of(content, "PICK", side) if h and h not in {c.get("hero") for c in mine}]
        for c in empty:
            x, y, w, h = c["box"]
            pad = w // 6
            crop = frame[max(0, y - pad):y + h + pad, max(0, x - pad):x + w + pad]
            if crop.size == 0:
                continue
            path = os.path.join(FACES, game_id, f"{side.lower()}-{c['place']}.png")
            os.makedirs(os.path.dirname(path), exist_ok=True)
            cv2.imwrite(path, crop)
            c["face"] = os.path.relpath(path, paths.DATA).replace(os.sep, "/")
            if len(empty) == 1 and len(left) == 1:
                c["guess"] = left[0]


def read_draft(dk: DraftKit, source: dash.DashSource, game: dict, start: float, earliest: float = 0) -> dict:
    # The record's heroes with ids where their names resolve (imported games name heroes without one).
    content = dk.names.resolved(game["content"])
    matcher = dk.matcher(known_heroes(content))
    year = year_of(game)
    columns = year is not None and year <= COLUMNS_UNTIL_YEAR
    with_start = TURNS_READ or year is None or year >= START_FROM_YEAR
    people = games.roster(game["id"])
    column_hits: list[float] = []
    aic_hits: list[float] = []
    t0 = time.perf_counter()
    end = start - DRAFT_AFTER
    lo = max(start - DRAFT_EARLIEST, earliest)
    near = max(start - DRAFT_BEFORE, lo)

    def frames_of(seconds):
        """Key frames in batches, so that only one batch of full pictures is held at a time."""
        seconds, last = list(seconds), None
        for k in range(0, len(seconds), 12):
            for t, f in source.keyframes(seconds[k:k + 12], 1920, 1080):
                if t != last:
                    last = t
                    yield t, f

    # The finds and the card art of the coarse frames, read again at the start of a draft read at its end only.
    looked: dict[float, tuple] = {}

    def heroes_on(seconds):
        out = []
        for t, f in frames_of(seconds):
            if year is not None and year >= aic.FROM_YEAR and aic.is_draft(f):
                aic_hits.append(t)
                out.append((t, 6))
                continue
            found = draft.finds(matcher, f)
            out.append((t, len(found)))
            if not TURNS_READ:
                looked[t] = (found, draft.cam_crops(f))
            if columns and column_draft.is_draft(column_draft.lines_of(f, dk.text), dk.columns[0], people):
                column_hits.append(t)
        return out

    def at_end(result: dict, shown: float | None) -> dict:
        """A draft read at its end only: its turns hold the heroes of the lock (bans by their places, picks by their
        cards), not in the order they were chosen, and no second; it began where the coarse look first showed heroes
        on the way back from `shown`, a second of the draft."""
        if TURNS_READ or shown is None:
            return result
        for turn in result["turns"]:
            turn["atSecond"] = None
        result["turnOrder"] = "cards"
        start, locked = draft.began(coarse, shown), result.get("lockedSecond")
        result["startSecond"] = None if not with_start else min(start, locked) if locked is not None else start
        # What the coarse look saw, to place the start of the draft again without reading the video.
        result["coarse"] = [[round(t), n] for t, n in coarse]
        return result

    # Where the draft is: a coarse look over the usual window, and further back when the heroes reach its edge or do
    # not show at all (some broadcasts show the players for minutes between the draft and the game). The last run of
    # frames showing heroes is the draft: an earlier one is more often a replay of the game before.
    if TURNS_READ:
        coarse = heroes_on(np.arange(near, end, COARSE))
        if (not any(n >= 6 for _, n in coarse) or [t for t, n in coarse if n >= 6][0] - near < LEAD) and lo < near:
            coarse = heroes_on(np.arange(lo, near, COARSE)) + coarse
    else:
        # The same frames, from the game backwards, until the draft is behind, or only until its end where its start is
        # not wanted; past the usual window only if it is not reached.
        grid = list(np.arange(near, end, COARSE))
        if lo < near:
            grid = list(np.arange(lo, near, COARSE)) + grid
        coarse = []

        def far_enough():
            if with_start:
                return draft.passed(coarse, COARSE)
            return draft.reached([t for t, n in coarse if n >= 6]) or columns and draft.reached(column_hits)

        while grid and not far_enough():
            batch, grid = grid[-COARSE_BATCH:], grid[:-COARSE_BATCH]
            coarse = heroes_on(batch) + coarse
    hits = [t for t, n in coarse if n >= 6]
    notes = []
    if len(aic_hits) >= AIC_FRAMES:
        return read_aic(dk, frames_of, game, content, people, draft.last_run(sorted(aic_hits)), lo, start, t0)
    if hits:
        run = draft.last_run(hits)
        span = (max(lo, run[0] - LEAD if TURNS_READ else run[-1] - END_LEAD), min(end, run[-1] + COARSE + TAIL))
        if span[0] < near:
            notes.append(f"draft found before the usual window, from {round(span[0])}")
    elif columns and column_hits and not TURNS_READ:
        # A draft in two columns shows no row of heroes: the reader of the columns reads it alone.
        span = (end, end)
        notes.append("no frame with six heroes on the coarse look, only the draft in two columns")
    else:
        span = (near, end)
        notes.append("no frame with six heroes on the coarse look")
    # The finds and the card art of every frame; the full pictures of the last ones only, for the names at the lock.
    step = FINE if TURNS_READ or not hits else END_FINE
    seen, recent = [], []
    for t, f in frames_of(np.arange(span[0], span[1], step)):
        seen.append((t, draft.finds(matcher, f), draft.cam_crops(f)))
        recent = (recent + [(t, f.copy())])[-8:]
    # The coarse frames of the draft before the end read: a draft over the player cameras shows its cards before the
    # picks there, which tells them from a picture that never changes.
    if not TURNS_READ and hits:
        began_at = draft.began(coarse, run[0])
        seen = [(t, *looked[t]) for t in sorted(looked) if began_at <= t < span[0]] + seen
    # A draft over the player cameras shows no pick the reader knows, so the coarse look finds it by its bans only, late:
    # while the first frame already shows bans in the camera ban row, the draft began earlier.
    for _ in range(3 if TURNS_READ else 0):
        if not seen or seen[0][0] - lo < FINE or draft.in_cam_ban_row(seen[0][1]) == 0:
            break
        first = seen[0][0]
        earlier = [(t, draft.finds(matcher, f), draft.cam_crops(f))
                   for t, f in frames_of(np.arange(max(lo, first - LEAD), first - FINE / 2, FINE)) if t < first]
        if not earlier:
            break
        seen = earlier + seen
        notes.append(f"bans already shown at {round(first)}, looked back to {round(seen[0][0])}")

    def worth(r):
        return draft.agreeing(r.turns, content), sum(1 for c in r.cards if c.get("hero"))

    def reading(seen):
        """The draft the frames show, the layout of the player cameras it was drawn over, if any, and the other
        reading, of the hero rows or over the cameras, to weigh it against by the players the cards name."""
        rows = draft.read([(t, s) for t, s, _ in seen], 1920, content)
        d, layout, tie = rows, None, None
        if worth(d) < (len(draft.TURNS), 10):
            # The draft over the player cameras shows picks as hero art only. The reader may still find some of that
            # art, even every pick, but not the cards at the lock, where the layout gives the lanes and the names.
            for k, lay in enumerate(draft.CAM_LAYOUTS):
                mine = [(t, s, crops[k]) for t, s, crops in seen]
                extra, cam_notes = draft.cam_picks(mine, content, lay, from_start=TURNS_READ)
                if not extra:
                    continue
                cam = draft.read(draft.with_cam_picks(mine, extra, lay), 1920, content)
                cam.notes.insert(0, f"picks read from the card art of the draft over the player cameras ({lay.name})")
                cam.notes += cam_notes
                if worth(cam) > worth(d):
                    d, layout = cam, lay
                elif layout is None and tie is None and worth(cam) == worth(d):
                    tie = (cam, lay)
        return d, layout, tie if layout is None else (rows, None)

    d, layout, other = reading(seen)
    # Where only the lock is wanted, the coarse look stopped at the end of the draft: its start is not known.
    if not hits:
        floor = span[0]
    else:
        floor = max(lo, run[0] - LEAD) if with_start else max(lo, span[0] - END_LOOKS * END_BACK)
    first = span[0]
    for _ in range(0 if TURNS_READ or not hits else END_LOOKS):
        if draft.agreeing(d.turns, content) >= END_AGREEING or first - floor < step:
            break
        earlier = [(t, draft.finds(matcher, f), draft.cam_crops(f))
                   for t, f in frames_of(np.arange(max(floor, first - END_BACK), first - step / 2, step)) if t < first]
        if not earlier:
            break
        notes.append(f"the end of the draft showed {draft.agreeing(d.turns, content)} heroes of the record, looked"
                     f" back to {round(earlier[0][0])}")
        first = earlier[0][0]
        seen = sorted(seen + earlier, key=lambda frame: frame[0])
        d, layout, other = reading(seen)
    if columns and column_hits and worth(d) < (len(draft.TURNS), 10):
        col, faces, looked = read_columns(dk, frames_of, game, content, people, sorted(column_hits), lo, end)
        if read_count(col.turns, content) > read_count(d.turns, content):
            notes.append("draft read from the names in two columns")
            return at_end({"startSecond": col.startSecond, "lockedSecond": col.lockedSecond, "turns": col.turns,
                           "cards": col.cards, "notes": notes + col.notes + draft.agree(col.turns, content),
                           "frames": len(seen) + looked, "fetchSeconds": round(time.perf_counter() - t0, 1),
                           "layout": "columns", "banFaces": faces}, draft.last_run(sorted(column_hits))[0])
        notes.append(f"the draft in two columns read {read_count(col.turns, content)} turns, fewer")
    fetched = time.perf_counter() - t0

    def named(r, lay):
        """The cards of a reading with the players named on them, and the frame of the lock they were read on."""
        if not r.cards or r.lockedSecond is None:
            return r.cards, None
        lock = min(recent, key=lambda tf: abs(tf[0] - r.lockedSecond))
        if abs(lock[0] - r.lockedSecond) > FINE:
            lock = source.keyframes([r.lockedSecond], 1920, 1080)[0]
        if lay is not None and lay.name_column:
            return draft.cam_names(lock[1], r.cards, lay, dk.text, people), lock
        return draft.card_names(lock[1], r.cards, dk.text, people), lock

    def players(cards):
        return sum(1 for c in cards if c.get("playerId"))

    cards, lock = named(d, layout)
    # Card art like the one over the player cameras also shows, a card off, in broadcasts whose cards sit where the hero
    # rows put them: the reading whose cards name more players is the broadcast's.
    if other is not None:
        other_cards, other_lock = named(*other)
        notes.append(f"players named: {players(cards)} by {layout.name if layout else 'the hero rows'},"
                     f" {players(other_cards)} by {other[1].name if other[1] else 'the hero rows'}")
        if players(other_cards) > players(cards):
            (d, layout), cards, lock = other, other_cards, other_lock
    d.notes = notes + d.notes
    notes = list(d.notes) + draft.agree(d.turns, content)
    if lock is not None:
        unseen_faces(game["id"], lock[1], cards, content)
    return at_end({"startSecond": d.startSecond, "lockedSecond": d.lockedSecond, "turns": d.turns, "cards": cards,
                   "notes": notes, "frames": len(seen), "fetchSeconds": round(fetched, 1)}, run[0] if hits else None)


def lanes_of(content: dict) -> dict[str, list[str]]:
    """Each side's heroes in lane order, as the record has them; those it gives no lane come last."""
    out = {}
    for side in content.get("sides") or []:
        seats = [p for p in side.get("participants") or [] if (p.get("hero") or {}).get("id")]
        seats.sort(key=lambda p: draft.LANES.index(p["lane"]) if p.get("lane") in draft.LANES else len(draft.LANES))
        out[side["side"]] = [p["hero"]["id"] for p in seats]
    return out


def people_by_side(content: dict, roster: list[dict]) -> dict[str, list[dict]]:
    return {s["side"]: [p for p in roster if p["team"] == s.get("teamId")] for s in content.get("sides") or []}


def read_aic(dk: DraftKit, frames_of, game: dict, content: dict, roster: list[dict], run: list[float], lo: float,
             start: float, t0: float) -> dict:
    """The draft and the loadout screens of a game of the AIC 2026 broadcast. run: the seconds of the coarse look that
    showed its draft strip."""
    portraits, emblems, arcana = dk.aic
    strips = [aic.strip_of(t, f)
              for t, f in frames_of(np.arange(max(lo, run[0] - COARSE), min(start, run[-1] + COARSE), FINE))
              if aic.is_draft(f)]
    d = aic.read_draft(strips, content, portraits)
    screens = aic.Loadouts(emblems, arcana, dk.panel, dk.text, lanes_of(content))
    for _, f in frames_of(np.arange(run[-1], start, LOADOUT_STEP)):
        if not aic.is_loadout(f):
            continue
        if (screens.emblem_frames if aic.shows_emblems(f) else screens.arcana_frames) < LOADOUT_FRAMES:
            screens.add(f)
    loadouts = screens.result(people_by_side(content, roster))
    named = {(x["side"], x["heroId"]): x for x in loadouts if x["playerId"]}
    for card in d.cards:
        seat = named.get((card["side"], card["hero"]))
        if seat:
            card.update(playerId=seat["playerId"], text=seat["text"])
    notes = d.notes + draft.agree(d.turns, content)
    notes.append(f"loadout screens read on {screens.emblem_frames} + {screens.arcana_frames} frames")
    if screens.unknown:
        notes.append("arcana not known: " + ", ".join(f"{k} ({n})" for k, n in screens.unknown.most_common(6)))
    return {"startSecond": d.startSecond, "lockedSecond": d.lockedSecond, "turns": d.turns, "cards": d.cards,
            "notes": notes, "frames": len(strips), "fetchSeconds": round(time.perf_counter() - t0, 1),
            "layout": aic.NAME, "loadouts": loadouts}


def read_count(turns: list[dict], content: dict) -> int:
    """Turns with a hero once held to the game's record."""
    held = [dict(t) for t in turns]
    draft.agree(held, content)
    return sum(1 for t in held if t.get("hero"))


def read_columns(dk: DraftKit, frames_of, game: dict, content: dict, roster: list[dict], hits: list[float],
                 lo: float, end: float):
    """The draft drawn in two columns (column_draft), read on a frame every COLUMN_FINE seconds around the frames of
    the coarse look that showed it. The ban circles no hero was sure for are kept as pictures for the owner to name.
    Returns the reading, those pictures and how many frames were looked at."""
    heroes, heads, every_hero = dk.columns
    run = draft.last_run(hits)
    span = (max(lo, run[0] - LEAD if TURNS_READ else run[-1] - END_LEAD), min(end, run[-1] + COARSE + TAIL))
    kept, looked = [], 0
    for t, f in frames_of(np.arange(span[0], span[1], COLUMN_FINE)):
        looked += 1
        lines = column_draft.lines_of(f, dk.text)
        if column_draft.has_ban_labels(lines):
            kept.append(column_draft.Frame(t, lines, column_draft.ban_lines(f, lines),
                                           column_draft.is_draft(lines, heroes, roster)))
    team = {s["side"]: s.get("teamId") for s in content.get("sides") or []}
    people = {side: [p for p in roster if p["team"] == t] for side, t in team.items()}
    r = column_draft.read(column_draft.draft_run(kept, 3 * COLUMN_FINE), heroes, heads, content, people, 1080,
                          every_hero)
    faces = []
    for u in r.unclear:
        path = os.path.join(FACES, game["id"], f"ban-{u['side'].lower()}-{u['phase'] + 1}-{u['slot'] + 1}.png")
        os.makedirs(os.path.dirname(path), exist_ok=True)
        cv2.imwrite(path, u["picture"])
        faces.append({"face": os.path.relpath(path, paths.DATA).replace(os.sep, "/"), "side": u["side"],
                      "phase": u["phase"], "slot": u["slot"]})
    return r, faces, looked


def year_of(game: dict) -> int | None:
    """The year of the game's tournament, else the year its series was scheduled (in seconds or milliseconds)."""
    if game.get("year"):
        return int(game["year"])
    try:
        at = float(game.get("scheduledAt"))
    except (TypeError, ValueError):
        return None
    return datetime.datetime.fromtimestamp(at / 1000 if at > 1e11 else at, datetime.timezone.utc).year


def day_of(game: dict) -> str | None:
    """The day (yyyy-mm-dd, UTC) the game started, else the day its series was scheduled."""
    for at in ((game.get("content") or {}).get("startedAt"), game.get("scheduledAt")):
        try:
            at = float(at)
        except (TypeError, ValueError):
            continue
        return datetime.datetime.fromtimestamp(at / 1000 if at > 1e11 else at, datetime.timezone.utc).date().isoformat()
    return None


def spells_of(game: dict) -> set[str] | None:
    """The spells the Wiki has at the patch in force on the game's day, which the panel's spell icons are matched
    with; None (every spell) when the day or the patch is not known or the Wiki cannot be reached."""
    content = game.get("content") or {}
    day = day_of(game)
    if not day:
        return None
    region, locale = content.get("region") or "VN", content.get("locale") or "vi-VN"
    try:
        return catalog.spells_at(run_build.WIKI, region, locale, catalog.patch_on(run_build.WIKI, region, day, locale))
    except (OSError, ValueError, KeyError) as error:
        log(game["id"][:8], "spells of the patch not read, every spell kept:", repr(error)[:160])
        return None


def read_panel(dk: DraftKit, source: dash.DashSource, game: dict, found: dict) -> dict:
    """Who played each hero of the game, read on the observer panel, with spells and main emblems for the years whose
    builds are read. Spells are matched only with those of the game's patch."""
    content = dk.names.resolved(game["content"])
    sides = lanes_of(content)
    people = people_by_side(content, games.roster(game["id"]))
    year = year_of(game)
    with_icons = year is not None and year >= BUILDS_FROM_YEAR
    spells = spells_of(game) if with_icons else None
    frames = source.keyframes(observer_panel.play_seconds(found, PANEL_FRAMES), 1920, 1080)
    if year is None or year < aic.FROM_YEAR:
        return observer_panel.read(frames, sides, people, dk.panel, dk.text, with_icons, spells)
    frames = list(frames)
    best = aic.best_board([aic.read_board(frames, sides, people, dk.panel, dk.text, with_icons, spells, board)
                       for board in aic.BOARDS], bool(people.get("BLUE") and people.get("RED")))
    if best is not None and len(best["players"]) == 10:
        return best
    # A board seen on a few frames but read badly must not hide the observer panel of the same game.
    panel = observer_panel.read(frames, sides, people, dk.panel, dk.text, with_icons, spells)
    return best if best is not None and aic.filled(best) > aic.filled(panel) else panel


def reads_panel(game: dict) -> bool:
    year = year_of(game)
    return year is None or year >= PANEL_FROM_YEAR


def build_step(game: dict) -> int | None:
    """Seconds between two looks at the item board, None for a game whose build is not read."""
    year = year_of(game)
    if year is None or year >= FULL_BUILD_FROM_YEAR:
        return BUILD_STEP
    return OLD_BUILD_STEP if year >= BUILDS_FROM_YEAR else None


def read_before(game_id: str) -> bool:
    """Whether a run before read this game without error."""
    path = os.path.join(OUT, f"{game_id}.json")
    if not os.path.exists(path):
        return False
    try:
        with open(path, encoding="utf-8") as handle:
            return json.load(handle).get("status") == "OK"
    except ValueError:
        return False


def run_video(video: str, wanted: set[str] | None = None, parts: set[str] | None = None) -> None:
    os.makedirs(OUT, exist_ok=True)
    rows, duration = scan.readings(video, 60, 720)
    found = scan.games_in(rows, 60)
    db = scan.db_games(video)
    pairs = scan.match(found, db, 60)
    log(video, f"{len(found)} games found, {len(db)} in the database, {sum(1 for f, d in pairs if f and d)} matched")
    todo = [(f, d) for f, d in pairs if f and d and (not wanted or d["id"] in wanted)
            and (d["content"].get("sourceTimestampSeconds") is None or wanted)]
    if not wanted and not parts:
        # A video stopped part way (out of memory, YouTube refusing) is read again from the first game not read.
        kept = [d["id"] for f, d in todo if read_before(d["id"])]
        if kept:
            log(video, f"{len(kept)} games read before, kept")
            todo = [(f, d) for f, d in todo if d["id"] not in kept]
    if not todo:
        return
    c = todo[0][1]["content"]
    kit = run_build.Kit(c.get("region") or "VN", c.get("locale") or "vi-VN")
    dk = DraftKit(kit)
    data = ytsource.info(video)
    fmt = ytsource.video_format(data)
    source = dash.DashSource(fmt["url"], {"User-Agent": fmt.get("http_headers", {}).get("User-Agent", "Mozilla/5.0")},
                             refresh=lambda: ytsource.video_format(ytsource.info(video, fresh=0))["url"]).open()
    previous = None
    parts = parts or PARTS
    for f, game in todo:
        began, before = time.perf_counter(), source.bytes
        content = game["content"]
        path = os.path.join(OUT, f"{game['id']}.json")
        result = {"gameId": game["id"], "version": game["version"], "tournament": game.get("tournament"),
                  "video": video, "found": f, "storedStart": content.get("sourceTimestampSeconds")}
        if parts != PARTS and os.path.exists(path):
            with open(path, encoding="utf-8") as handle:
                kept = json.load(handle)
            result.update({k: kept[k] for k in PARTS if k in kept and k not in parts})
        before_it = [g for g in found if g["start"] < f["start"]]
        earliest = before_it[-1]["end"] + 60 if before_it else 0
        try:
            if "draft" in parts:
                result["draft"] = read_draft(dk, source, game, f["start"], earliest)
            # The build path, read as for a recorded game, on a copy that carries the found start and pauses.
            timed = dict(game, content=dict(content, sourceTimestampSeconds=f["start"],
                                            timeline=dict(content.get("timeline") or {}, pauses=[
                                                {"atSeconds": p["atSeconds"], "durationSeconds": p["durationSeconds"]}
                                                for p in f["pauses"]])))
            if not content.get("durationSeconds"):
                timed["content"]["durationSeconds"] = f["lastClock"] + 30
            timed["_lattice"] = previous
            if "build" in parts and build_step(game):
                result["build"] = run_build.read_game(kit, source, timed, build_step(game), False)
                previous = timed.get("_lattice") or previous
            if "panel" in parts and reads_panel(game):
                result["panel"] = read_panel(dk, source, game, f)
            result["status"] = "OK"
        except dash.Blocked:
            raise
        except Exception as error:  # one game failing must not stop the video
            result["status"] = "ERROR"
            result["error"] = repr(error)[:400]
        result["bytes"] = source.bytes - before
        result["seconds"] = round(time.perf_counter() - began, 1)
        with open(path, "w", encoding="utf-8") as handle:
            json.dump(result, handle, ensure_ascii=False, indent=1)
        d = result.get("draft") or {}
        read_turns = sum(1 for t in d.get("turns") or [] if t.get("hero") and not t.get("filled"))
        panel = result.get("panel") or {}
        log(video, content.get("number"), game["id"][:8], result["status"], f"start {f['start']}",
            f"draft {read_turns}/18", f"panel {len(panel.get('players') or [])}/10",
            f"{result['bytes'] / 1e6:.1f} MB {result['seconds']}s",
            "; ".join(d.get("notes") or [])[:160], result.get("error", ""))


def main():
    video = sys.argv[1].strip()  # a list written on Windows leaves a carriage return
    wanted = set(filter(None, (run_build.opt("games") or "").split(","))) or None
    parts = set(filter(None, (run_build.opt("parts") or "").split(","))) or None
    run_video(video, wanted, parts)


if __name__ == "__main__":
    main()
