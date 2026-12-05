"""Applies out/patches.jsonl to the live games, as draft content, filling only what each game has nothing of yet.

Runs on the VPS next to /root/backfill-links/run_on_vps.py, wrapped by importer_access.sh grant/revoke.
  check [tournament text]   read-only: what each game would get, and what it already has
  apply [tournament text]   writes; resumable through ledger.jsonl; stops at the first refusal
A field the game already has (a build, fights, draft turns, a start, a player) is never changed. Nothing is published.
A later round writes to its own ledger (FILLS_LEDGER) and names the earlier ones (FILLS_EARLIER): it fills only the
parts an earlier round did not fill, in the games it wrote as well as in new ones.
"""
import copy
import json
import os
import sys

sys.path.insert(0, os.environ.get("BACKFILL_DIR", "/root/backfill-links"))

HERE = os.path.dirname(os.path.abspath(__file__))
LEDGER = os.environ.get("FILLS_LEDGER") or os.path.join(HERE, "ledger.jsonl")
# Ledgers of earlier rounds, separated by os.pathsep: a part that an earlier round filled in a game is not filled
# again, so a part the owner cleared since stays clear.
EARLIER = [path for path in os.environ.get("FILLS_EARLIER", "").split(os.pathsep) if path]
PART_OF_FILLED = {"start": "start", "pauses": "start", "fights": "fights", "draft": "draft", "player": "players",
                  "build": "builds"}
# GameRules of community-service.
MAX_BUILD_STEPS = 24
INVENTORY_SLOTS = 6


def _key(selection) -> str | None:
    return (selection or {}).get("id")


def fit_build(steps: list[dict], duration: int | None) -> list[dict] | None:
    """The steps as the API takes a build: each item once (an item bought again keeps only its first step), a step
    replacing only items bought before it and still held, times within the game that never go back, at most 24 steps
    and 6 items held at the end. None when the steps cannot be made to fit."""
    built, held, out, previous = set(), set(), [], None
    for step in steps:
        item, at = _key(step.get("item")), step.get("atSeconds")
        if item is None or item in built:
            continue
        if at is not None and (at < 0 or (duration is not None and at > duration)
                               or (previous is not None and at < previous)):
            continue
        step = dict(step)
        if "replaces" in step:
            replaces, named = [], set()
            for gone in step["replaces"] or []:
                key = _key(gone)
                if key and key != item and key not in named and key in held:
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
    if {"pauses", "fights"} & set(done):
        # The timeline's lists are all required once it exists.
        timeline.setdefault("pauses", [])
        timeline.setdefault("events", [])
        timeline.setdefault("fights", [])
        c["timeline"] = timeline
    if fills.get("draft") and not ((c.get("draft") or {}).get("turns")):
        c["draft"] = fills["draft"]
        done.append("draft")
    seats = {}
    for side in c.get("sides") or []:
        for p in side.get("participants") or []:
            hid = (p.get("hero") or {}).get("id")
            if hid:
                seats[(side["side"], hid)] = p
    taken = {p.get("playerId") for p in seats.values() if p.get("playerId")}
    for f in fills.get("players") or []:
        p = seats.get((f["side"], f["heroId"]))
        if p is not None and not p.get("playerId") and f["playerId"] not in taken:
            p["playerId"] = f["playerId"]
            taken.add(f["playerId"])
            done.append("player")
    for f in fills.get("builds") or []:
        p = seats.get((f["side"], f["heroId"]))
        fitted = fit_build(f["steps"], c.get("durationSeconds"))
        if p is not None and not p.get("build") and fitted:
            p["build"] = fitted
            done.append("build")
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
    count = {"games": 0, "nothing": 0, "written": 0, "skippedDone": 0}
    filled = {}
    for row in rows(only):
        if row["id"] in written:
            count["skippedDone"] += 1
            continue
        fills = {part: value for part, value in row["fills"].items() if part not in before.get(row["id"], ())}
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
