"""Applies out/patches.jsonl to the live games, as draft content, filling only what each game has nothing of yet.

Runs on the VPS next to /root/backfill-links/run_on_vps.py, wrapped by importer_access.sh grant/revoke.
  check [tournament text]   read-only: what each game would get, and what it already has
  apply [tournament text]   writes; resumable through ledger.jsonl; a game the API finds invalid is noted in
                            ledger.refused.jsonl and left as it was, any other refusal stops the run
A field the game already has (a build, fights, objectives, draft turns, a start, a player, a spell, emblems, arcana,
stats) is never changed. Nothing is published. One list is added to: objectives read before the bosses were told apart
often end at 15:00, and take what was read later. And fights or objectives that are still exactly what an earlier
reading gave make room for a better one (fill "again"): what somebody changed or cleared since stays as it is.
A later round writes to its own ledger (FILLS_LEDGER) and names the earlier ones (FILLS_EARLIER): it fills only the
parts an earlier round did not fill, in the games it wrote as well as in new ones.
"""
import copy
import json
import os
import re
import sys
import unicodedata

sys.path.insert(0, os.environ.get("BACKFILL_DIR", "/root/backfill-links"))

HERE = os.path.dirname(os.path.abspath(__file__))
LEDGER = os.environ.get("FILLS_LEDGER") or os.path.join(HERE, "ledger.jsonl")
# Ledgers of earlier rounds, separated by os.pathsep: a part that an earlier round filled in a game is not filled
# again, so a part the owner cleared since stays clear.
EARLIER = [path for path in os.environ.get("FILLS_EARLIER", "").split(os.pathsep) if path]
PART_OF_FILLED = {"start": "start", "pauses": "start", "fights": "fights", "objectives": "objectives",
                  "fightsAgain": "again", "objectivesAgain": "again",
                  "draft": "draft", "bans": "draft", "draftSpan": "draft", "readBans": "bans",
                  "player": "players", "build": "builds", "spell": "spells", "enchantment": "enchantments",
                  "arcana": "arcana", "sideStats": "stats", "playerStats": "stats"}
# Broadcasts show the main tier-3 emblem only: the emblems read are a part of the loadout, with this note (the one the
# screenshot imports use).
PANEL_EMBLEM_NOTE = "Phát sóng chỉ hiện phù hiệu chính cấp 3."
# Emblems and arcana of a screen that shows them all, when some could not be read.
PART_READ_NOTE = {"enchantments": "Video chiếu đủ phù hiệu nhưng có ô chưa đọc được.",
                  "arcana": "Video chiếu đủ ngọc nhưng có màu chưa đọc được."}
# A refused game is noted here and the run goes on with the next one.
REFUSED = os.path.splitext(LEDGER)[0] + ".refused.jsonl"
# GameRules of community-service.
MAX_BUILD_STEPS = 24
MAX_BUILD_REPLACED = 2
INVENTORY_SLOTS = 6
MAX_DRAFT_TURNS = 40
MAX_BANS = 4
MAX_VIDEO_SECOND = 172_800


def _key(selection) -> str | None:
    return (selection or {}).get("id")


def _identity(selection) -> str | None:
    """A hero as GameRules tells heroes apart: by id, else by its name."""
    if not selection:
        return None
    if selection.get("id"):
        return selection["id"]
    name = unicodedata.normalize("NFKC", (selection.get("name") or "").strip().lower())
    return name or None


def fit_draft(draft: dict, live: int | None, sides: list[dict]) -> dict | None:
    """The draft as the API takes it: marks and seconds inside the draft span and before the game starts, seconds that
    never go back (a second earlier than the turn before is cleared), a hero for every pick, no hero twice, and the
    line-ups and bans of each side among the turns of that side. None when it cannot be made to fit."""
    d = copy.deepcopy(draft)
    turns = d.get("turns") or []
    if not turns or len(turns) > MAX_DRAFT_TURNS or any(t.get("order") != i + 1 for i, t in enumerate(turns)):
        return None

    start, locked = d.get("startSecond"), d.get("lockedSecond")
    if start is not None and not (0 <= start <= MAX_VIDEO_SECOND and (live is None or start <= live)):
        start = None
    if locked is not None and (not 0 <= locked <= MAX_VIDEO_SECOND or start is not None and locked < start
                               or live is not None and locked > live):
        locked = None
    d["startSecond"], d["lockedSecond"] = start, locked
    previous = -1
    for t in turns:
        at = t.get("atSecond")
        if at is None:
            continue
        if (start is None or at < start or locked is not None and at > locked or live is not None and at > live
                or at < previous):
            t["atSecond"] = None
        else:
            previous = at

    heroes = [_identity(t.get("hero")) for t in turns]
    if any(t.get("kind") == "PICK" and not h for t, h in zip(turns, heroes)):
        return None
    if len([h for h in heroes if h]) != len({h for h in heroes if h}):
        return None
    for side in sides:
        drafted = {kind: {h for t, h in zip(turns, heroes) if h and t.get("side") == side.get("side")
                          and t.get("kind") == kind} for kind in ("BAN", "PICK")}
        if any(_identity(b) and _identity(b) not in drafted["BAN"] for b in side.get("bans") or []):
            return None
        if any(_identity(p.get("hero")) and _identity(p.get("hero")) not in drafted["PICK"]
               for p in side.get("participants") or []):
            return None
    return d


def fit_span(span: dict, live: int | None) -> dict | None:
    """The span of a draft read at its end only, as the API takes a draft without turns: it starts, then locks, both
    on the video and before the game starts. Games before 2026 keep the lock alone (ADR-059). None when it does not
    fit."""
    start, locked = span.get("startSecond"), span.get("lockedSecond")
    if locked is None or not 0 <= locked <= MAX_VIDEO_SECOND or start is not None and not 0 <= start <= locked:
        return None
    if live is not None and locked > live:
        return None
    return {"startSecond": start, "lockedSecond": locked, "turns": []}


def fit_build(steps: list[dict], duration: int | None) -> list[dict] | None:
    """The steps as the API takes a build: each item once (an item bought again keeps only its first step, and the next
    step replaces what it had replaced), a step replacing at most two items bought before it and still held (the next
    step takes the others), times within the game that never go back, at most 24 steps and 6 items held at the end.
    None when the steps cannot be made to fit."""
    built, held, out, previous, waiting = set(), set(), [], None, []
    for step in steps:
        item, at = _key(step.get("item")), step.get("atSeconds")
        if item is None or item in built:
            waiting += step.get("replaces") or []
            continue
        if at is not None and (at < 0 or (duration is not None and at > duration)
                               or (previous is not None and at < previous)):
            continue
        step = dict(step)
        if waiting:
            step["replaces"], waiting = [*(step.get("replaces") or []), *waiting], []
        if "replaces" in step:
            replaces, named = [], set()
            for gone in step["replaces"] or []:
                key = _key(gone)
                if key and key != item and key not in named and key in held:
                    if len(replaces) == MAX_BUILD_REPLACED:
                        waiting.append(gone)
                        continue
                    named.add(key)
                    held.discard(key)
                    replaces.append(gone)
            step["replaces"] = replaces
        for part in step.get("from") or []:
            held.discard(_key(part))
        built.add(item)
        held.add(item)
        out.append(step)
        previous = at if at is not None else previous
    if not out or len(out) > MAX_BUILD_STEPS:
        return None
    later = [{_key(s) for s in (x.get("from") or []) + (x.get("replaces") or [])} for x in out]
    kept = sum(1 for i, s in enumerate(out)
               if not s.get("sold") and not any(_key(s["item"]) in names for names in later[i + 1:]))
    return out if kept <= INVENTORY_SLOTS else None


MAX_FIGHTS = 80
MAX_FIGHT_SECONDS = 600
MAX_PAUSE_SECONDS = 21_600
SAME_WITHIN = 15  # seconds between two readings of one thing taken
BOSSES_AT = 900  # second of the game from which bosses stand on the map, and overlays may move their counters


def fit_fights(fights: list[dict], duration: int | None) -> list[dict]:
    """The fights inside the game, in the order they began: one running past the end of the game ends with it."""
    out = []
    for fight in sorted(fights, key=lambda f: f["fromSeconds"]):
        fight = dict(fight)
        if duration is not None:
            if fight["fromSeconds"] >= duration:
                continue
            fight["toSeconds"] = min(fight["toSeconds"], duration)
        if fight["fromSeconds"] < 0 or not 0 < fight["toSeconds"] - fight["fromSeconds"] <= MAX_FIGHT_SECONDS:
            continue
        out.append(fight)
    return out[:MAX_FIGHTS]


def fit_objectives(events: list[dict], duration: int | None) -> list[dict]:
    """What the teams took inside the game, in the order of the clock."""
    return [e for e in sorted(events, key=lambda e: e["atSeconds"])
            if e["atSeconds"] >= 0 and (duration is None or e["atSeconds"] <= duration)]


def lacking(events: list[dict], objectives: list[dict]) -> list[dict]:
    """The objectives a timeline lacks: all of them without events; those from BOSSES_AT on when readings of before the
    bosses were told apart (ids "v1", "v2"...) recorded the others and nothing later."""
    if not events:
        return objectives
    read = all(re.fullmatch(r"v\d+", e.get("id") or "") for e in events)
    if not read or any((e.get("atSeconds") or 0) >= BOSSES_AT for e in events):
        return []
    # What was taken right before 15:00 may be read a few seconds later the second time.
    left, out = list(events), []
    for e in objectives:
        same = next((old for old in left if all(old.get(k) == e.get(k) for k in ("side", "objective"))
                     and abs(old["atSeconds"] - e["atSeconds"]) <= SAME_WITHIN), None)
        if same:
            left.remove(same)
        elif e["atSeconds"] >= BOSSES_AT:
            out.append(e)
    return out


def untouched(recorded: list[dict], told: list[dict]) -> bool:
    """Whether a timeline's list is still what a reading gave: the record adds only fields that say nothing."""
    return bool(recorded) and len(recorded) == len(told) and all(
        {k: v for k, v in now.items() if v not in (None, [], "")} == {k: v for k, v in was.items() if v is not None}
        for now, was in zip(recorded, told))


def fit_pauses(pauses: list[dict], duration: int | None) -> list[dict]:
    """The pauses inside the game, each later than the one before."""
    out = []
    for pause in pauses:
        at = pause.get("atSeconds")
        if (at is None or at < 0 or (duration is not None and at > duration) or (out and at <= out[-1]["atSeconds"])
                or not 1 <= (pause.get("durationSeconds") or 0) <= MAX_PAUSE_SECONDS):
            continue
        out.append(pause)
    return out


def merged(content: dict, fills: dict) -> tuple[dict, list[str]]:
    """The content with the fills applied where it is empty, and what was filled."""
    c = copy.deepcopy(content)
    done = []
    timeline = c.get("timeline") or {}
    duration = c.get("durationSeconds")
    if fills.get("start") and c.get("sourceTimestampSeconds") is None:
        c["sourceTimestampSeconds"] = fills["start"]["sourceTimestampSeconds"]
        done.append("start")
        pauses = fit_pauses(fills["start"]["pauses"], duration)
        if not timeline.get("pauses") and pauses:
            timeline["pauses"] = pauses
            done.append("pauses")
    fights = fit_fights(fills.get("fights") or [], duration)
    if fights and not timeline.get("fights"):
        timeline["fights"] = fights
        done.append("fights")
    objectives = fit_objectives(fills.get("objectives") or [], duration)
    added = lacking(timeline.get("events") or [], objectives)
    if added:
        timeline["events"] = (timeline.get("events") or []) + added
        done.append("objectives")
    for part, key, fit in (("fights", "fights", fit_fights), ("objectives", "events", fit_objectives)):
        better = (fills.get("again") or {}).get(part)
        if better and any(untouched(timeline.get(key) or [], fit(told, duration)) for told in better["told"]):
            timeline[key] = fit(better["now"], duration)
            done.append(part + "Again")
    if {"pauses", "fights", "objectives", "fightsAgain", "objectivesAgain"} & set(done):
        # The timeline's lists are all required once it exists.
        timeline.setdefault("pauses", [])
        timeline.setdefault("events", [])
        timeline.setdefault("fights", [])
        c["timeline"] = timeline
    now = c.get("draft") or {}
    if fills.get("draft") and not fills["draft"].get("turns") and not now.get("turns") \
            and now.get("startSecond") is None and now.get("lockedSecond") is None:
        fitted = fit_span(fills["draft"], c.get("sourceTimestampSeconds"))
        if fitted:
            c["draft"] = fitted
            done.append("draftSpan")
    elif fills.get("draft") and not now.get("turns"):
        fitted = fit_draft(fills["draft"], c.get("sourceTimestampSeconds"), c.get("sides") or [])
        if fitted:
            c["draft"] = fitted
            done.append("draft")
            # A published game lists every hero banned in a turn among its side's bans: a side the record keeps no
            # ban for (games before 2021) takes those of the draft.
            for side in c.get("sides") or []:
                banned = [t["hero"] for t in fitted["turns"]
                          if t.get("kind") == "BAN" and t.get("side") == side.get("side") and _identity(t.get("hero"))]
                if banned and not any(_identity(b) for b in side.get("bans") or []):
                    side["bans"] = banned
                    done.append("bans")
    # A side the record keeps no ban for takes the bans read at the end of the draft: each hero once in the game, none
    # that a team plays, four at most.
    taken_heroes = {_identity(b) for side in c.get("sides") or [] for b in side.get("bans") or []}
    taken_heroes |= {_identity(p.get("hero")) for side in c.get("sides") or [] for p in side.get("participants") or []}
    for read in fills.get("bans") or []:
        side = next((s for s in c.get("sides") or [] if s.get("side") == read["side"]), None)
        if side is None or any(_identity(b) for b in side.get("bans") or []):
            continue
        heroes = []
        for hero in read["heroes"]:
            if _identity(hero) and _identity(hero) not in taken_heroes and len(heroes) < MAX_BANS:
                heroes.append(hero)
                taken_heroes.add(_identity(hero))
        if heroes:
            side["bans"] = heroes
            done.append("readBans")
    # A seat by its hero as the record tells heroes apart: by id, else by name (imported games). A fill names the hero
    # as the record does ("hero"); fills of earlier rounds give its id only.
    seats = {}
    for side in c.get("sides") or []:
        for p in side.get("participants") or []:
            hero = _identity(p.get("hero"))
            if hero:
                seats[(side["side"], hero)] = p
    taken = {p.get("playerId") for p in seats.values() if p.get("playerId")}
    for f in fills.get("players") or []:
        p = seats.get((f["side"], _identity(f.get("hero")) or f["heroId"]))
        if p is not None and not p.get("playerId") and f["playerId"] not in taken:
            p["playerId"] = f["playerId"]
            taken.add(f["playerId"])
            done.append("player")
    for f in fills.get("builds") or []:
        p = seats.get((f["side"], _identity(f.get("hero")) or f["heroId"]))
        fitted = fit_build(f["steps"], c.get("durationSeconds"))
        if p is not None and not p.get("build") and fitted:
            p["build"] = fitted
            done.append("build")
    for f in fills.get("spells") or []:
        p = seats.get((f["side"], _identity(f.get("hero")) or f["heroId"]))
        if p is not None and not p.get("spell"):
            p["spell"] = f["spell"]
            done.append("spell")
    for part, name in (("enchantments", "enchantment"), ("arcana", "arcana")):
        for f in fills.get(part) or []:
            p = seats.get((f["side"], _identity(f.get("hero")) or f["heroId"]))
            now = (p or {}).get(part) or {}
            if p is None or now.get("entries") or now.get("status", "UNKNOWN") != "UNKNOWN":
                continue
            # All that a screen showed of the loadout, or else the main emblem alone.
            entries, note = f.get("entries"), None if f.get("complete") else PART_READ_NOTE[part]
            if entries is None:
                entries, note = [{"tier": 3, "primary": True, "selection": f["enchantment"],
                                  "branchCode": f["branchCode"]}], PANEL_EMBLEM_NOTE
            p[part] = {"note": note, "status": "PARTIAL" if note else "KNOWN", "entries": entries,
                       "observedAtSeconds": now.get("observedAtSeconds")}
            done.append(name)
    # The numbers a stats screen showed after the game (ADR-061): a side, or a seat of the player the screen named,
    # that has no stats yet takes those read; a number not read stays out.
    for f in fills.get("sideStats") or []:
        side = next((s for s in c.get("sides") or [] if s.get("side") == f["side"]), None)
        stats = {k: v for k, v in f["stats"].items() if v is not None}
        if side is not None and not side.get("stats") and stats:
            side["stats"] = stats
            done.append("sideStats")
    for f in fills.get("playerStats") or []:
        side = next((s for s in c.get("sides") or [] if s.get("side") == f["side"]), None)
        p = next((p for p in (side or {}).get("participants") or [] if p.get("playerId") == f["playerId"]), None)
        stats = {k: v for k, v in f["stats"].items() if v is not None}
        if p is not None and not p.get("stats") and stats:
            p["stats"] = stats
            done.append("playerStats")
    return c, done


def rows(only):
    with open(os.path.join(HERE, "patches.jsonl"), encoding="utf-8") as handle:
        for line in handle:
            row = json.loads(line)
            if not only or only in row["tournament"]:
                yield row


def filled_before() -> dict[str, set[str]]:
    """The parts of the fills that the earlier rounds wrote, by game."""
    parts = {}
    for path in EARLIER:
        with open(path, encoding="utf-8") as handle:
            for line in handle:
                row = json.loads(line)
                parts.setdefault(row["id"], set()).update(PART_OF_FILLED[d] for d in row["filled"])
    return parts


def main(write, only):
    import run_on_vps
    api = run_on_vps.RenewingApi(run_on_vps.ORIGIN + "/api/community/v1")
    written = set()
    if os.path.exists(LEDGER):
        with open(LEDGER, encoding="utf-8") as handle:
            written = {json.loads(line)["id"] for line in handle}
    before = filled_before()
    count = {"games": 0, "nothing": 0, "written": 0, "refused": 0, "skippedDone": 0}
    filled = {}
    for row in rows(only):
        if row["id"] in written:
            count["skippedDone"] += 1
            continue
        # A better reading looks for itself whether the earlier one still stands.
        fills = {part: value for part, value in row["fills"].items()
                 if part == "again" or part not in before.get(row["id"], ())}
        if not fills:
            count["nothing"] += 1
            continue
        status, now = api.call("GET", "/admin/games/" + row["id"])
        if status != 200:
            print("GET", row["id"], status)
            continue
        count["games"] += 1
        content, done = merged(now["content"], fills)
        if not done:
            count["nothing"] += 1
            continue
        for d in done:
            filled[d] = filled.get(d, 0) + 1
        if not write:
            continue
        status, result = api.call("PUT", "/admin/games/" + row["id"], {"version": now["version"], "content": content})
        if status == 400 and (result or {}).get("code") == "TOURNAMENT_INVALID_CONTENT":
            # The game is left as it was; anything else (access, a version conflict, the server) stops the run.
            print(row["id"], "refused:", result.get("missingFields"), flush=True)
            with open(REFUSED, "a", encoding="utf-8") as handle:
                handle.write(json.dumps({"id": row["id"], "filled": done, "fields": result.get("missingFields")})
                             + "\n")
            count["refused"] += 1
            continue
        if status != 200:
            raise SystemExit(f"{row['id']} -> {status} {json.dumps(result, ensure_ascii=False)[:800]}")
        with open(LEDGER, "a", encoding="utf-8") as handle:
            handle.write(json.dumps({"id": row["id"], "from": now["version"], "to": result["version"],
                                     "filled": done}) + "\n")
        count["written"] += 1
        if count["written"] % 50 == 0:
            print(count["written"], "written", flush=True)
    print(count, filled)


if __name__ == "__main__":
    main(sys.argv[1] == "apply", sys.argv[2] if len(sys.argv) > 2 else None)
