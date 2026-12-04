"""Applies out/patches.jsonl to the live games, as draft content, filling only what each game has nothing of yet.

Runs on the VPS next to /root/backfill-links/run_on_vps.py, wrapped by importer_access.sh grant/revoke.
  check [tournament text]   read-only: what each game would get, and what it already has
  apply [tournament text]   writes; resumable through ledger.jsonl; stops at the first refusal
A field the game already has (a build, fights, draft turns, a start, a player) is never changed. Nothing is published.
"""
import copy
import json
import os
import sys

sys.path.insert(0, os.environ.get("BACKFILL_DIR", "/root/backfill-links"))

HERE = os.path.dirname(os.path.abspath(__file__))
LEDGER = os.path.join(HERE, "ledger.jsonl")


def merged(content: dict, fills: dict) -> tuple[dict, list[str]]:
    """The content with the fills applied where it is empty, and what was filled."""
    c = copy.deepcopy(content)
    done = []
    timeline = c.get("timeline") or {}
    if fills.get("start") and c.get("sourceTimestampSeconds") is None:
        c["sourceTimestampSeconds"] = fills["start"]["sourceTimestampSeconds"]
        done.append("start")
        if not timeline.get("pauses") and fills["start"]["pauses"]:
            timeline["pauses"] = fills["start"]["pauses"]
            done.append("pauses")
    if fills.get("fights") and not timeline.get("fights"):
        timeline["fights"] = fills["fights"]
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
        if p is not None and not p.get("build"):
            p["build"] = f["steps"]
            done.append("build")
    return c, done


def rows(only):
    with open(os.path.join(HERE, "patches.jsonl"), encoding="utf-8") as handle:
        for line in handle:
            row = json.loads(line)
            if not only or only in row["tournament"]:
                yield row


def main(write, only):
    import run_on_vps
    api = run_on_vps.RenewingApi(run_on_vps.ORIGIN + "/api/community/v1")
    written = set()
    if os.path.exists(LEDGER):
        with open(LEDGER, encoding="utf-8") as handle:
            written = {json.loads(line)["id"] for line in handle}
    count = {"games": 0, "nothing": 0, "written": 0, "skippedDone": 0}
    filled = {}
    for row in rows(only):
        if row["id"] in written:
            count["skippedDone"] += 1
            continue
        status, now = api.call("GET", "/admin/games/" + row["id"])
        if status != 200:
            print("GET", row["id"], status)
            continue
        count["games"] += 1
        content, done = merged(now["content"], row["fills"])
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
