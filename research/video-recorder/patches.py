"""What the readings add to each game, as fills that a writer applies only where the game has nothing yet.

One line per game in out/patches.jsonl: {"id", "tournament", "fills": {...}} where fills may hold
  "builds":  [{"side", "heroId", "hero", "steps": [...]}]     for participants whose build is empty
  "fights":  [Fight JSON]                                     when the timeline has no fight
  "objectives": [TimelineEvent JSON]                          towers, monsters and bosses each team took, when the
                                                              timeline has no event
  "again":   {"fights" | "objectives": {"told", "now"}}       a better reading, for a timeline that still holds
                                                              exactly what one of the earlier readings ("told") gave
  "draft":   {startSecond, lockedSecond, turns}               when the draft has no turn; a draft read at its end
                                                              only has no turns: its span fills a draft without marks
  "bans":    [{"side", "heroes"}]                             a side's bans read at the end of the draft, for a side
                                                              that has none
  "start":   {"sourceTimestampSeconds", "pauses"}             when the game has no start in its video
  "players": [{"side", "heroId", "hero", "playerId"}]         for participants without a player
  "spells":  [{"side", "heroId", "hero", "spell"}]            for participants without a spell (2021 on)
  "enchantments": [{"side", "heroId", "hero", "enchantment", "branchCode"}]
                                                              main tier-3 emblem, where none is recorded (2021 on)
      or instead of the last two {"entries", "complete"}      all emblems, read from a screen that shows them
  "arcana":  [{"side", "heroId", "hero", "entries", "complete"}]
                                                              arcana with counts, where none is recorded (2021 on)
Players come from the pick cards, else from the observer panel during play (read with the draft by run_unread.py,
or alone for timed games by run_panel.py); spells and emblems from the panel. The panel reads a player beside the hero
in play, so where it names another player for a card's hero, the panel's is kept; where most cards it can check name
other players, the cards were put a card off and none of their players is kept. A seat
the record gives to another player than the video shows is not changed: it is listed in out/seat_conflicts.jsonl
for the owner to look at. A game found in the video can be paired with the wrong record (games are paired by how long
they last): when most heroes its draft cards show are none of the record's picks, nothing of it is filled and it is
listed in out/wrong_records.jsonl. When the observer panel found the record's players on its heroes all the same, the
cards were misread and only the draft is left out.
A read hero ("hero" of a turn, build or player) is written as the game's record names it, by its name alone where the
record has no id (games imported from Liquipedia), so that the writer finds its seat.
Fills are built from the laptop copy only to say what there is; the writer checks every one against the live game.

Usage: python patches.py
"""

from __future__ import annotations

import glob
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import build_path  # noqa: E402
import catalog  # noqa: E402
import draft  # noqa: E402
import hero_names  # noqa: E402
import paths  # noqa: E402

OUT = paths.OUT
WIKI = paths.WIKI
# Games of earlier years keep only the tier 3 items of their builds; from this year on tier 2 items are steps too.
# Games before BUILDS_FROM_YEAR get no build.
FULL_BUILD_FROM_YEAR = 2026
BUILDS_FROM_YEAR = 2021
# GameRules.MIN_BUILD_TIER of community-service: a build that names a lower item, even as a part, is never published.
MIN_PART_TIER = 2
# Emblems and arcana of a complete loadout.
EMBLEMS = 5
ARCANA = 30
# A player's end-of-game numbers (ADR-061) as the game keeps them.
PLAYER_STATS = ("kills", "deaths", "assists", "gold", "damageDealt", "damageTaken")


def selection(by_id: dict, item_id: str) -> dict:
    return {"id": item_id, "name": by_id[item_id]["name"]}


def parts_of(ids: list[str] | None, by_id: dict) -> list[dict]:
    return [selection(by_id, i) for i in ids or [] if (by_id[i].get("tier") or MIN_PART_TIER) >= MIN_PART_TIER]


def build_steps(steps: list[dict], by_id: dict) -> list[dict]:
    out = []
    for s in steps:
        step = {"item": selection(by_id, s["item"]), "from": parts_of(s.get("from"), by_id),
                "role": s["role"], "atSeconds": s.get("atSeconds")}
        if s.get("replaces"):
            step["replaces"] = parts_of(s["replaces"], by_id)
        if s.get("sold"):
            step["sold"] = True
        out.append(step)
    return out


def given(step: dict, by_id: dict) -> bool:
    """Whether the step is an item that an emblem gave its hero at the start."""
    until = build_path.GIVEN_UNTIL.get((by_id.get(step["item"]) or {}).get("code"))
    return until is not None and step.get("atSeconds") is not None and step["atSeconds"] < until


def builds_of(result: dict, by_id: dict, min_tier: int | None = 2) -> list[dict]:
    """The build of each row, with the steps of items of min_tier and up and without the items an emblem gave (results
    read before the reader knew those); a row left with none has no build, and so has every row when min_tier is
    None."""
    if result.get("status") != "OK" or min_tier is None:
        return []
    out = []
    for r in result.get("rows") or []:
        steps = [s for s in r.get("steps") or [] if (by_id.get(s["item"]) or {}).get("tier", 3) >= min_tier
                 and not given(s, by_id)]
        if r.get("heroId") and steps:
            out.append({"side": r["side"], "heroId": r["heroId"], "steps": build_steps(steps, by_id)})
    return out


def tournament_years() -> dict[str, int]:
    """The year of each tournament by name, from the laptop database; none when it cannot be reached."""
    try:
        import games
        rows = games._query("select json_build_object('name', name, 'year', coalesce(season_year,"
                            " extract(year from starts_on)::int))::text from tournament.tournament"
                            " where deleted_at is null")
    except Exception as error:  # every build keeps its tier 2 items
        print("tournament years not read:", repr(error)[:200])
        return {}
    return {t["name"]: t["year"] for t in map(json.loads, rows) if t.get("name") and t.get("year")}


def min_tier_of(tournament: str | None, years: dict[str, int]) -> int | None:
    """The lowest tier of the items kept in builds of the tournament's games, None when they keep no build."""
    year = years.get(tournament or "")
    if year is None or year >= FULL_BUILD_FROM_YEAR:
        return 2
    return 3 if year >= BUILDS_FROM_YEAR else None


def records(ids: list[str]) -> dict[str, dict]:
    """The current content of the games, from the laptop database; none when it cannot be reached."""
    if not ids:
        return {}
    try:
        import games
        quoted = ",".join(f"'{i}'" for i in ids)
        rows = games._query(f"select json_build_object('id', id, 'content', content)::text from tournament.game"
                            f" where id in ({quoted})")
    except Exception as error:  # the turns stay as read
        print("game records not read:", repr(error)[:200])
        return {}
    return {g["id"]: g["content"] for g in map(json.loads, rows)}


def panel_parts(panel: dict, with_icons: bool, recorded, by_id: dict, seated: set) -> dict:
    """The players, spells and main emblems the observer panel read, as fills; players only for heroes the pick cards
    did not seat (seated: (side, heroId)), spells and emblems only with_icons. recorded(side, heroId) names the hero as
    the game's record does."""
    out = {"players": [{"side": p["side"], "heroId": p["heroId"], "playerId": p["playerId"],
                        "hero": recorded(p["side"], p["heroId"])}
                       for p in panel.get("players") or [] if (p["side"], p["heroId"]) not in seated]}
    if with_icons:
        out["spells"] = [{"side": s["side"], "heroId": s["heroId"], "hero": recorded(s["side"], s["heroId"]),
                          "spell": selection(by_id, s["id"])} for s in panel.get("spells") or [] if s["id"] in by_id]
        out["enchantments"] = [{"side": e["side"], "heroId": e["heroId"], "hero": recorded(e["side"], e["heroId"]),
                                "enchantment": selection(by_id, e["id"]), "branchCode": by_id[e["id"]].get("branch")}
                               for e in panel.get("emblems") or []
                               if e["id"] in by_id and by_id[e["id"]].get("branch")]
    return {k: v for k, v in out.items() if v}


def loadout_parts(loadouts: list[dict], recorded, by_id: dict) -> dict:
    """The emblems and arcana read from the loadout screens of a broadcast that shows them, as fills: complete with
    five emblems, and with ten arcana of each colour."""
    emblems, arcana = [], []
    for row in loadouts:
        seat = {"side": row["side"], "heroId": row["heroId"], "hero": recorded(row["side"], row["heroId"])}
        entries = [{"selection": selection(by_id, e["id"]), "primary": e["primary"], "tier": e["tier"],
                    "branchCode": e["branchCode"]} for e in row.get("emblems") or [] if e["id"] in by_id]
        if entries:
            emblems.append(dict(seat, entries=entries, complete=len(entries) == EMBLEMS))
        pages = [{"selection": selection(by_id, a["id"]), "count": a["count"], "color": a["color"]}
                 for a in row.get("arcana") or [] if a["id"] in by_id]
        if pages:
            arcana.append(dict(seat, entries=pages, complete=sum(a["count"] for a in pages) == ARCANA))
    return {k: v for k, v in (("enchantments", emblems), ("arcana", arcana)) if v}


def read_again(reading: dict) -> dict:
    """The fights and the objectives of a reading that differ from what an earlier one of the game gave."""
    out = {}
    for part in ("fights", "objectives"):
        told = [t[part] for t in reading.get("told") or [] if t.get(part) and t[part] != reading.get(part)]
        if told and reading.get(part):
            out[part] = {"told": told, "now": reading[part]}
    return out


def stats_parts(reading: dict) -> dict:
    """The numbers of a stats screen (run_stats.py, ADR-061) as fills: each side's and each named player's, without
    the numbers not read."""
    sides = [{"side": side, "stats": {k: v for k, v in numbers.items() if v is not None}}
             for side, numbers in (reading.get("sides") or {}).items()]
    players = [{"side": p["side"], "playerId": p["playerId"],
                "stats": {k: p[k] for k in PLAYER_STATS if p.get(k) is not None}} for p in reading.get("players") or []]
    return {k: v for k, v in (("sideStats", [s for s in sides if s["stats"]]),
                              ("playerStats", [p for p in players if p["stats"]])) if v}


def seat_conflicts(resolved: dict | None, players: list[dict]) -> list[dict]:
    """The read players whose hero the record already gives to another player: {side, heroId, recorded, read}."""
    if not resolved:
        return []
    seats = {(side["side"], (p.get("hero") or {}).get("id")): p.get("playerId")
             for side in resolved.get("sides") or [] for p in side.get("participants") or []}
    return [{"side": f["side"], "heroId": f["heroId"], "recorded": seats[(f["side"], f["heroId"])],
             "read": f["playerId"]}
            for f in players if seats.get((f["side"], f["heroId"])) not in (None, f["playerId"])]


def as_recorded(names: hero_names.Names, record: dict | None, side: str, hero_id: str, by_id: dict) -> dict:
    """A read hero as the game's record names it on that side (by its name alone where the record has no id), else
    as the catalogue does."""
    return (names.selection_in(record, side, hero_id) if record else None) or {"id": hero_id,
                                                                                 "name": by_id[hero_id]["name"]}


def draft_fills(d: dict, turns: list[dict]) -> dict:
    """The fills of a draft reading, whose turns are held to the record. A draft read in full fills its turns when
    each has a hero. One read at its end only ("turnOrder": "cards") holds the heroes of the lock in its turns, not in
    the order they were chosen: it fills the span of the draft, or its lock alone (games before 2026, ADR-059), and
    each side's bans by their places."""
    marks = {key: round(d[key]) if d.get(key) is not None else None for key in ("startSecond", "lockedSecond")}
    if d.get("turnOrder") != "cards":
        return {"draft": dict(marks, turns=turns)} if turns and all(t["hero"] for t in turns) else {}
    out = {}
    if marks["lockedSecond"] is not None:
        out["draft"] = dict(marks, turns=[])
    bans = [{"side": side, "heroes": [t["hero"] for t in turns if t["kind"] == "BAN" and t["side"] == side
                                      and t.get("hero")]} for side in ("BLUE", "RED")]
    if any(b["heroes"] for b in bans):
        out["bans"] = [b for b in bans if b["heroes"]]
    return out

def wrong_record(cards: list[dict], resolved: dict, least: int = 6) -> tuple[bool, int, int]:
    """Whether a found game was paired with another game's record: at least `least` heroes on its draft cards and
    fewer than half of them among the record's picks (either side: some records do not know the sides). Returns that,
    how many heroes the cards show and how many of them the record picks."""
    shown = {c["hero"] for c in cards if c.get("hero")}
    picks = set(draft.pool_of(resolved, "PICK", "BLUE")) | set(draft.pool_of(resolved, "PICK", "RED"))
    inside = len(shown & picks)
    return len(shown) >= least and 2 * inside < len(shown), len(shown), inside


def checked_by_panel(cards: list[dict], panel: dict) -> list[dict]:
    """The card players the observer panel does not contradict. The panel reads each player beside the hero in play;
    when most cards it reads name another player, the cards were put a card off and none is kept."""
    seen = {(p["side"], p["heroId"]): p["playerId"] for p in panel.get("players") or []}
    checked = [c for c in cards if (c["side"], c["heroId"]) in seen]
    differ = [c for c in checked if seen[(c["side"], c["heroId"])] != c["playerId"]]
    if len(differ) * 2 > len(checked):
        return []
    return [c for c in cards if c not in differ]


def seen_in_play(panel: dict, least: int = 6) -> bool:
    """Whether the observer panel found at least `least` of the record's heroes in play, each with a player of the two
    teams: the game is the record's, whatever its draft cards seem to show."""
    return len({(p["side"], p["heroId"]) for p in panel.get("players") or []}) >= least


def main():
    things = catalog.things(WIKI, "VN", "vi-VN")
    by_id = {t["id"]: t for t in things}
    # The catalogue kept on disk may predate arcana the band reads (run_band.py).
    for a in catalog.arcana(WIKI, "VN", "vi-VN"):
        by_id.setdefault(a["id"], dict(a, kind="arcana"))
    names = hero_names.Names([t for t in things if t["kind"] == "hero"])
    fills: dict[str, dict] = {}
    tournaments: dict[str, str] = {}
    years = tournament_years()
    for f in glob.glob(os.path.join(OUT, "builds", "*.json")):
        r = json.load(open(f, encoding="utf-8"))
        b = builds_of(r, by_id, min_tier_of(r.get("tournament"), years))
        if b:
            fills.setdefault(r["gameId"], {})["builds"] = b
            tournaments[r["gameId"]] = r.get("tournament") or ""
    for f in glob.glob(os.path.join(OUT, "fights", "*.json")):
        r = json.load(open(f, encoding="utf-8"))
        if r["fights"]:
            fills.setdefault(r["gameId"], {})["fights"] = r["fights"]
        if r.get("objectives"):
            fills.setdefault(r["gameId"], {})["objectives"] = r["objectives"]
        better = read_again(r)
        if better:
            fills.setdefault(r["gameId"], {})["again"] = better
    unread = [json.load(open(f, encoding="utf-8")) for f in glob.glob(os.path.join(OUT, "unread", "*.json"))]
    panels = [json.load(open(f, encoding="utf-8")) for f in glob.glob(os.path.join(OUT, "panel", "*.json"))]
    bands = [r for r in (json.load(open(f, encoding="utf-8")) for f in glob.glob(os.path.join(OUT, "band", "*.json")))
             if r.get("loadouts")]
    read = sorted({r["gameId"] for r in unread + panels if r.get("status") == "OK"} | {r["gameId"] for r in bands})
    by_game = records(read)
    if read and not by_game:
        # Without the records nothing holds a reading to its game: no wrong pairing is found, no turn is checked.
        raise SystemExit("no game record read: start the database first")
    conflicts = []
    wrong = []

    def add_panel(r: dict, cards: list[dict], card_conflicts: bool) -> None:
        """Adds to the game's fills the players the cards read and, after them, the panel's players, spells and
        emblems; lists the seats the record gives to someone else."""
        record = by_game.get(r["gameId"])
        g = fills.setdefault(r["gameId"], {})
        tournaments[r["gameId"]] = r.get("tournament") or ""
        panel = panel_parts(r.get("panel") or {}, min_tier_of(r.get("tournament"), years) is not None,
                            lambda side, hero: as_recorded(names, record, side, hero, by_id), by_id,
                            {(p["side"], p["heroId"]) for p in cards})
        resolved = names.resolved(record) if record is not None else None
        for source, read in (("card", cards if card_conflicts else []), ("panel", panel.get("players") or [])):
            conflicts.extend(dict(c, id=r["gameId"], tournament=r.get("tournament") or "", source=source)
                             for c in seat_conflicts(resolved, read))
        players = cards + panel.pop("players", [])
        if players:
            g["players"] = players
        for part, value in panel.items():
            g.setdefault(part, value)

    for r in unread:
        if r.get("status") != "OK":
            continue
        record = by_game.get(r["gameId"])
        d = r.get("draft") or {"turns": []}
        if record is not None:
            is_wrong, shown, inside = wrong_record(d.get("cards") or [], names.resolved(record))
            if is_wrong and seen_in_play(r.get("panel") or {}):
                d = {"turns": []}
            elif is_wrong:
                wrong.append({"id": r["gameId"], "tournament": r.get("tournament") or "", "video": r.get("video"),
                              "start": r["found"]["start"], "heroesShown": shown, "inRecord": inside})
                continue
        g = fills.setdefault(r["gameId"], {})
        tournaments[r["gameId"]] = r.get("tournament") or ""
        found = r["found"]
        g["start"] = {"sourceTimestampSeconds": found["start"],
                      "pauses": [{"atSeconds": p["atSeconds"], "durationSeconds": p["durationSeconds"]}
                                 for p in found["pauses"]]}
        # Results read before the reader cleared seconds out of turn order and held turns to the game's record.
        raw = [dict(t) for t in d["turns"]]
        draft.drop_out_of_order(raw)
        if record is not None:
            draft.agree(raw, names.resolved(record))
        turns = [{"order": t["order"], "kind": t["kind"], "side": t["side"],
                  "hero": as_recorded(names, record, t["side"], t["hero"], by_id) if t.get("hero") else None,
                  "atSecond": t.get("atSecond")} for t in raw]
        g.update(draft_fills(d, turns))
        players = [{"side": c["side"], "heroId": c["hero"], "playerId": c["playerId"],
                    "hero": as_recorded(names, record, c["side"], c["hero"], by_id)}
                   for c in d.get("cards") or [] if c.get("hero") and c.get("playerId")]
        add_panel(r, checked_by_panel(players, r.get("panel") or {}), True)
        if min_tier_of(r.get("tournament"), years) is not None:
            full = loadout_parts(d.get("loadouts") or [],
                                 lambda side, hero: as_recorded(names, record, side, hero, by_id), by_id)
            # A whole set of emblems takes the place of the main one read during play.
            seats = {(e["side"], e["heroId"]) for e in full.get("enchantments") or []}
            full["enchantments"] = (full.get("enchantments") or []) + [
                e for e in g.get("enchantments") or [] if (e["side"], e["heroId"]) not in seats]
            g.update({part: value for part, value in full.items() if value})
        b = builds_of(r.get("build") or {}, by_id, min_tier_of(r.get("tournament"), years))
        for row in b:
            row["hero"] = as_recorded(names, record, row["side"], row["heroId"], by_id)
        if b:
            g["builds"] = b
    # Arcana read from the band of the Vietnamese broadcast (run_band.py), where no loadout screen gave them.
    for r in bands:
        record = by_game.get(r["gameId"])
        full = loadout_parts(r["loadouts"], lambda side, hero: as_recorded(names, record, side, hero, by_id), by_id)
        if full.get("arcana"):
            tournaments[r["gameId"]] = r.get("tournament") or ""
            fills.setdefault(r["gameId"], {}).setdefault("arcana", full["arcana"])
    # The numbers of the stats screen after the game (run_stats.py).
    for f in glob.glob(os.path.join(OUT, "stats", "*.json")):
        r = json.load(open(f, encoding="utf-8"))
        parts = stats_parts(r)
        if parts:
            tournaments[r["gameId"]] = r.get("tournament") or ""
            fills.setdefault(r["gameId"], {}).update(parts)
    # Timed games whose panel was read alone (run_panel.py).
    for r in panels:
        if r.get("status") == "OK":
            add_panel(r, (fills.get(r["gameId"]) or {}).get("players") or [], False)
    with open(os.path.join(OUT, "patches.jsonl"), "w", encoding="utf-8") as handle:
        for gid, g in sorted(fills.items()):
            handle.write(json.dumps({"id": gid, "tournament": tournaments.get(gid, ""), "fills": g},
                                    ensure_ascii=False) + "\n")
    with open(os.path.join(OUT, "seat_conflicts.jsonl"), "w", encoding="utf-8") as handle:
        for c in conflicts:
            handle.write(json.dumps(c, ensure_ascii=False) + "\n")
    with open(os.path.join(OUT, "wrong_records.jsonl"), "w", encoding="utf-8") as handle:
        for w in wrong:
            handle.write(json.dumps(w, ensure_ascii=False) + "\n")
    kinds = {}
    for g in fills.values():
        for k in g:
            kinds[k] = kinds.get(k, 0) + 1
    print(len(fills), "games", kinds, len(conflicts), "seats read as another player than recorded,", len(wrong),
          "games paired with another game's record")


if __name__ == "__main__":
    main()
