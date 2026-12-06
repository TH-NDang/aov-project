"""Lists games whose teams look recorded on the wrong side: the player names read on the draft cards of each side
belong mostly to the team the game records on the other side. Nothing is changed; the list is for the owner to check.

Usage: side_check.py [results dir]   (default: the reader's out/unread), writes out/side_check.jsonl
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import games  # noqa: E402
import paths  # noqa: E402

# A game is listed when at least this many names were read and more of them sit on the other team's side than on
# their own.
MIN_NAMED = 3


def verdict(cards: list[dict], teams: dict[str, str], team_of: dict[str, set[str]]) -> dict:
    """How many named cards sit on their own team's side and how many on the other's. teams: side -> team id;
    team_of: player id -> the team ids the player played for in the tournament."""
    own = other = unknown = 0
    for card in cards:
        player = card.get("playerId")
        if not player:
            continue
        side_team = teams.get(card.get("side"))
        other_team = next((t for s, t in teams.items() if s != card.get("side")), None)
        mine = team_of.get(player, set())
        if side_team in mine and other_team not in mine:
            own += 1
        elif other_team in mine and side_team not in mine:
            other += 1
        else:
            unknown += 1
    return {"own": own, "other": other, "unknown": unknown,
            "swapped": own + other >= MIN_NAMED and other > own}


def facts(game_ids: list[str]) -> dict[str, dict]:
    """The recorded side of each team and the tournament teams of the players, by game."""
    quoted = ",".join(f"'{g}'" for g in game_ids)
    rows = games._query(f"""select json_build_object('id', g.id,
            'sides', (select json_object_agg(x->>'side', x->>'teamId') from jsonb_array_elements(g.content->'sides') x),
            'players', (select coalesce(json_object_agg(p.player_id, p.teams), '{{}}') from (
                select r.player_id, json_agg(distinct r.team_id) teams from tournament.roster_membership r
                where r.tournament_id = s.tournament_id and r.deleted_at is null group by r.player_id) p))::text
        from tournament.game g join tournament.series s on s.id = g.series_id where g.id in ({quoted})""")
    out = {}
    for row in rows:
        f = json.loads(row)
        out[f["id"]] = {"sides": f["sides"] or {}, "players": {k: set(v) for k, v in (f["players"] or {}).items()}}
    return out


def main():
    root = sys.argv[1] if len(sys.argv) > 1 else os.path.join(paths.DATA, "out", "unread")
    results = []
    for name in sorted(os.listdir(root)):
        if not name.endswith(".json"):
            continue
        with open(os.path.join(root, name), encoding="utf-8") as handle:
            r = json.load(handle)
        cards = (r.get("draft") or {}).get("cards") or []
        if r.get("status") == "OK" and sum(1 for c in cards if c.get("playerId")) >= MIN_NAMED:
            results.append(r)
    listed, checked = [], 0
    for start in range(0, len(results), 200):
        part = results[start:start + 200]
        known = facts([r["gameId"] for r in part])
        for r in part:
            f = known.get(r["gameId"])
            if not f:
                continue
            checked += 1
            v = verdict(r["draft"]["cards"], f["sides"], f["players"])
            if v["swapped"]:
                listed.append({"gameId": r["gameId"], "tournament": r.get("tournament"), "video": r.get("video"),
                               **{k: v[k] for k in ("own", "other", "unknown")}})
    path = os.path.join(paths.DATA, "out", "side_check.jsonl")
    with open(path, "w", encoding="utf-8") as handle:
        for row in listed:
            handle.write(json.dumps(row, ensure_ascii=False) + "\n")
    print(f"{checked} games checked, {len(listed)} look swapped -> {path}")


if __name__ == "__main__":
    main()
