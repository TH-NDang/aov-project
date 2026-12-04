"""Reads games of a video that were never recorded from it: where they start and pause (from the game clock), their
draft in turn order with the names on the pick cards, and the build path of every player.

The heroes and bans of these games are known (Liquipedia), so the draft is read with those 18 heroes only, which is
fast and leaves little to mistake; the reading gives their order, seconds and the players on the cards.

Writes out/unread/<gameId>.json per game. Usage: python run_unread.py <videoId> [--games=id,id] [--keep]
"""

from __future__ import annotations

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

import catalog  # noqa: E402
import dash  # noqa: E402
import draft  # noqa: E402
import games  # noqa: E402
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
log = run_build.log


def roster(game_id: str) -> list[dict]:
    rows = games._query(f"""select json_build_object('id', p.id, 'name', p.name, 'aliases', p.content->'aliases',
            'team', r.team_id, 'lane', r.lane)::text
        from tournament.game g join tournament.series s on s.id::text = g.content->>'seriesId'
        join tournament.roster_membership r on r.tournament_id::text = s.content->>'tournamentId'
             and r.team_id::text in (s.content->>'teamAId', s.content->>'teamBId') and r.deleted_at is null
        join tournament.player p on p.id = r.player_id and p.deleted_at is null
        where g.id = '{game_id}'""")
    out = []
    for r in rows:
        p = json.loads(r)
        aliases = [a if isinstance(a, str) else (a or {}).get("name", "") for a in (p.get("aliases") or [])]
        out.append({"id": p["id"], "name": p["name"], "names": [a for a in aliases if a], "team": p["team"],
                    "lane": p["lane"]})
    return out


class DraftKit:
    def __init__(self, kit: run_build.Kit):
        self.kit = kit
        self.reader = Reader(IconStore(fetch=catalog.icon_fetch), None, threads=4)
        self.text = TextReader(threads=2)

    def matcher(self, hero_ids: set[str]) -> Matcher:
        heroes = [{"kind": "hero", "id": t["id"], "name": t["name"], "icons": t["icons"][:1],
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


def read_draft(dk: DraftKit, source: dash.DashSource, game: dict, start: float) -> dict:
    content = game["content"]
    ids = known_heroes(content)
    matcher = dk.matcher(ids)
    seconds = list(np.arange(start - DRAFT_BEFORE, start - DRAFT_AFTER, 2))
    t0 = time.perf_counter()
    frames = source.keyframes(seconds, 1920, 1080)
    fetched = time.perf_counter() - t0
    seen = [(t, draft.finds(matcher, f)) for t, f in frames]
    d = draft.read(seen, 1920)
    people = roster(game["id"])
    cards = d.cards
    if cards and d.lockedSecond is not None:
        lock = min(frames, key=lambda tf: abs(tf[0] - d.lockedSecond))[1]
        cards = draft.card_names(lock, cards, dk.text, people)
    # Bans and picks the reading found against those the database knows.
    by_side = {s["side"]: s for s in content.get("sides") or []}
    notes = list(d.notes)
    for t in d.turns:
        if t["hero"] is None:
            continue
        side = by_side.get(t["side"]) or {}
        pool = ([(b or {}).get("id") for b in side.get("bans") or []] if t["kind"] == "BAN"
                else [(p.get("hero") or {}).get("id") for p in side.get("participants") or []])
        if t["hero"] not in pool:
            notes.append(f"turn {t['order']}: hero not among the {t['kind'].lower()}s of {t['side']} in the database")
    return {"startSecond": d.startSecond, "lockedSecond": d.lockedSecond, "turns": d.turns, "cards": cards,
            "notes": notes, "frames": len(frames), "fetchSeconds": round(fetched, 1)}


def fill_missing_turns(turns: list[dict], content: dict) -> list[str]:
    """A turn the reading left empty takes the one hero of its kind and side that no other turn took."""
    notes = []
    by_side = {s["side"]: s for s in content.get("sides") or []}
    for kind in ("BAN", "PICK"):
        for side in ("BLUE", "RED"):
            mine = [t for t in turns if t["kind"] == kind and t["side"] == side]
            empty = [t for t in mine if t["hero"] is None]
            if not empty:
                continue
            s = by_side.get(side) or {}
            pool = ([(b or {}).get("id") for b in s.get("bans") or []] if kind == "BAN"
                    else [(p.get("hero") or {}).get("id") for p in s.get("participants") or []])
            left = [h for h in pool if h and h not in {t["hero"] for t in mine}]
            if len(empty) == 1 and len(left) == 1:
                empty[0]["hero"] = left[0]
                empty[0]["atSecond"] = None
                empty[0]["filled"] = True
                notes.append(f"turn {empty[0]['order']}: the one {kind.lower()} of {side} left, second unknown")
    return notes


def run_video(video: str, wanted: set[str] | None = None) -> None:
    os.makedirs(OUT, exist_ok=True)
    rows, duration = scan.readings(video, 60, 720)
    found = scan.games_in(rows, 60)
    db = scan.db_games(video)
    pairs = scan.match(found, db, 60)
    log(video, f"{len(found)} games found, {len(db)} in the database, {sum(1 for f, d in pairs if f and d)} matched")
    todo = [(f, d) for f, d in pairs if f and d and (not wanted or d["id"] in wanted)
            and (d["content"].get("sourceTimestampSeconds") is None or wanted)]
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
    for f, game in todo:
        began, before = time.perf_counter(), source.bytes
        content = game["content"]
        result = {"gameId": game["id"], "version": game["version"], "tournament": game.get("tournament"),
                  "video": video, "found": f, "storedStart": content.get("sourceTimestampSeconds")}
        try:
            result["draft"] = read_draft(dk, source, game, f["start"])
            result["draft"]["notes"] += fill_missing_turns(result["draft"]["turns"], content)
            # The build path, read as for a recorded game, on a copy that carries the found start and pauses.
            timed = dict(game, content=dict(content, sourceTimestampSeconds=f["start"],
                                            timeline=dict(content.get("timeline") or {}, pauses=[
                                                {"atSeconds": p["atSeconds"], "durationSeconds": p["durationSeconds"]}
                                                for p in f["pauses"]])))
            if not content.get("durationSeconds"):
                timed["content"]["durationSeconds"] = f["lastClock"] + 30
            timed["_lattice"] = previous
            result["build"] = run_build.read_game(kit, source, timed, 15, False)
            previous = timed.get("_lattice") or previous
            result["status"] = "OK"
        except dash.Blocked:
            raise
        except Exception as error:  # one game failing must not stop the video
            result["status"] = "ERROR"
            result["error"] = repr(error)[:400]
        result["bytes"] = source.bytes - before
        result["seconds"] = round(time.perf_counter() - began, 1)
        with open(os.path.join(OUT, f"{game['id']}.json"), "w", encoding="utf-8") as handle:
            json.dump(result, handle, ensure_ascii=False, indent=1)
        d = result.get("draft") or {}
        read_turns = sum(1 for t in d.get("turns") or [] if t.get("hero") and not t.get("filled"))
        log(video, content.get("number"), game["id"][:8], result["status"], f"start {f['start']}",
            f"draft {read_turns}/18", f"{result['bytes'] / 1e6:.1f} MB {result['seconds']}s",
            "; ".join(d.get("notes") or [])[:160], result.get("error", ""))


def main():
    video = sys.argv[1]
    wanted = set(filter(None, (run_build.opt("games") or "").split(","))) or None
    run_video(video, wanted)


if __name__ == "__main__":
    main()
