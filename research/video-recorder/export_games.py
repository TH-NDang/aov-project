"""Exports the games of named tournaments, with their series time, tournament name and the rosters of both teams, to a
JSON file a machine without the database (the VPS) reads through RECORDER_GAMES.

Usage: python export_games.py <out.json> "<tournament name>" ...
       python export_games.py <out.json> --running   (the tournaments running now, games.running)
"""

from __future__ import annotations

import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import games  # noqa: E402


def export(names: list[str]) -> list[dict]:
    quoted = ",".join("'" + n.replace("'", "''") + "'" for n in names)
    rows = games._query(f"""select json_build_object('id', g.id, 'version', g.version, 'content', g.content,
            'scheduledAt', s.content->>'scheduledAt', 'tournament', t.content->>'name',
            'year', coalesce(t.season_year, extract(year from t.starts_on)::int),
            'roster', (select coalesce(json_agg(json_build_object('id', p.id, 'name', p.name,
                               'aliases', p.content->'aliases', 'team', r.team_id, 'lane', r.lane)), '[]')
                       from tournament.roster_membership r
                       join tournament.player p on p.id = r.player_id and p.deleted_at is null
                       where r.tournament_id::text = s.content->>'tournamentId' and r.deleted_at is null
                         and r.team_id::text in (s.content->>'teamAId', s.content->>'teamBId')))::text
        from tournament.game g join tournament.series s on s.id::text = g.content->>'seriesId'
        join tournament.tournament t on t.id::text = s.content->>'tournamentId'
        where g.deleted_at is null and t.content->>'name' in ({quoted})""")
    out = []
    for row in rows:
        g = json.loads(row)
        people = []
        for p in g.pop("roster") or []:
            aliases = [a if isinstance(a, str) else (a or {}).get("name", "") for a in (p.get("aliases") or [])]
            people.append({"id": p["id"], "name": p["name"], "names": [a for a in aliases if a], "team": p["team"],
                           "lane": p["lane"]})
        g["roster"] = people
        out.append(g)
    return out


def main():
    target, names = sys.argv[1], sys.argv[2:]
    if names == ["--running"]:
        names = games.running()
        print("running:", ", ".join(names) or "none")
    found = export(names) if names else []
    with open(target, "w", encoding="utf-8") as handle:
        json.dump(found, handle, ensure_ascii=False)
    print(len(found), "games written to", target)


if __name__ == "__main__":
    main()
