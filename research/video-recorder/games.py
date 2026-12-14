"""Games of the community database through psql in the local database container (laptop copy of live)."""

from __future__ import annotations

import json
import os
import subprocess

CONTAINER = os.environ.get("AOV_DB_CONTAINER", "wiki-service-postgres-1")
# The login of the community database: "wiki" in the laptop copy, "community" on the server (infra/postgres).
DB_USER = os.environ.get("AOV_DB_USER", "wiki")
# The days around a tournament's own that count as running, as the YouTube updates of the server count them
# (community.tournament-updates.days-before/after, ADR-049), in the zone of the Vietnamese broadcasts.
DAYS_BEFORE = 1
DAYS_AFTER = 3
ZONE = "Asia/Ho_Chi_Minh"
# A machine without the database (the VPS) reads the games from a file exported on the laptop instead:
# a JSON list of {id, version, content, tournament}.
GAMES_FILE = os.environ.get("RECORDER_GAMES")


_loaded: list[dict] = []


def _from_file() -> list[dict]:
    if not _loaded:
        with open(GAMES_FILE, encoding="utf-8") as handle:
            _loaded.extend(json.load(handle))
    return _loaded


def in_video(video: str) -> list[dict]:
    """Games whose source is the video, in the order they were played (series time, then game number); each
    {id, version, content, scheduledAt, tournament, year}."""
    if GAMES_FILE:
        out = [g for g in _from_file() if video in (g["content"].get("sourceUrl") or "")]
    else:
        out = [json.loads(r) for r in _query(f"""select json_build_object('id', g.id, 'version', g.version,
                'content', g.content, 'scheduledAt', s.content->>'scheduledAt', 'tournament', t.content->>'name',
                'year', coalesce(t.season_year, extract(year from t.starts_on)::int))::text
            from tournament.game g join tournament.series s on s.id::text = g.content->>'seriesId'
            join tournament.tournament t on t.id::text = s.content->>'tournamentId'
            where g.deleted_at is null and g.content->>'sourceUrl' like '%{video}%'""")]
    return sorted(out, key=lambda g: (float(g.get("scheduledAt") or 0), g["content"].get("number") or 0))


def roster(game_id: str) -> list[dict]:
    """The players of the game's two teams in its tournament: {id, name, names, team, lane}."""
    if GAMES_FILE:
        return next((g.get("roster") or [] for g in _from_file() if g["id"] == game_id), [])
    rows = _query(f"""select json_build_object('id', p.id, 'name', p.name, 'aliases', p.content->'aliases',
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


def _query(sql: str) -> list[str]:
    env = dict(os.environ, MSYS_NO_PATHCONV="1")
    out = subprocess.run(["docker", "exec", CONTAINER, "psql", "-U", DB_USER, "-d", "community", "-At", "-c", sql],
                         capture_output=True, env=env, timeout=120, encoding="utf-8", errors="replace")
    if out.returncode != 0:
        raise RuntimeError(out.stderr.strip()[:500])
    return [line for line in out.stdout.splitlines() if line.strip()]


def by_video(video_id: str) -> list[dict]:
    rows = _query(f"""select json_build_object('id', id, 'version', version, 'content', content)::text
        from tournament.game where deleted_at is null and content->>'sourceUrl' like '%{video_id}%'
        order by (content->>'sourceTimestampSeconds')::numeric nulls last""")
    return [json.loads(r) for r in rows]


def by_id(game_id: str) -> dict:
    rows = _query(f"""select json_build_object('id', id, 'version', version, 'content', content)::text
        from tournament.game where id = '{game_id}'""")
    return json.loads(rows[0])


def participants(content: dict) -> list[dict]:
    out = []
    for side in content.get("sides") or []:
        for p in side.get("participants") or []:
            hero = (p.get("hero") or {}).get("id")
            if hero:
                end, complete = None, False
                snaps = p.get("equipmentSnapshots") or []
                if snaps:
                    last = max(snaps, key=lambda s: s.get("atSeconds") or 0)
                    slots = last.get("slots") or []
                    end = [s["item"]["id"] for s in slots if s.get("known") and s.get("item")]
                    complete = len(slots) == 6 and all(s.get("known") for s in slots)
                out.append({"side": side["side"], "lane": p.get("lane"), "heroId": hero,
                            "heroName": p["hero"].get("name"), "playerId": p.get("playerId"), "end": end,
                            "endComplete": complete,
                            "hasBuild": bool(p.get("build"))})
    return out


def video_to_game(content: dict):
    """A function from a video second to the game second, holding the clock through recorded pauses."""
    start = content.get("sourceTimestampSeconds")
    pauses = sorted((content.get("timeline") or {}).get("pauses") or [], key=lambda p: p["atSeconds"])

    def convert(v: float) -> float:
        g = v - start
        for p in pauses:
            if g <= p["atSeconds"]:
                break
            g -= min(p["durationSeconds"], g - p["atSeconds"])
        return g

    return convert


def video_span(content: dict) -> tuple[float, float]:
    """Video seconds from the game's start to its end, counting recorded pauses."""
    start = content.get("sourceTimestampSeconds")
    pauses = (content.get("timeline") or {}).get("pauses") or []
    return start, start + (content.get("durationSeconds") or 0) + sum(p["durationSeconds"] for p in pauses)


def video_id(url: str | None) -> str | None:
    import re
    if not url:
        return None
    hit = re.search(r"(?:v=|youtu\.be/|/live/|/embed/)([A-Za-z0-9_-]{11})", url)
    return hit.group(1) if hit else None


def timed_by_tournament(names: list[str]) -> list[dict]:
    """Games of the named tournaments that know where they start and how long they last in their video."""
    if GAMES_FILE:
        return [g for g in _from_file() if g.get("tournament") in names
                and g["content"].get("sourceTimestampSeconds") is not None and g["content"].get("durationSeconds")]
    quoted = ",".join("'" + n.replace("'", "''") + "'" for n in names)
    rows = _query(f"""select json_build_object('id', g.id, 'version', g.version, 'content', g.content,
            'tournament', t.content->>'name')::text
        from tournament.game g join tournament.series s on s.id::text = g.content->>'seriesId'
        join tournament.tournament t on t.id::text = s.content->>'tournamentId'
        where g.deleted_at is null and t.content->>'name' in ({quoted})
          and (g.content->>'sourceTimestampSeconds') is not null and (g.content->>'durationSeconds') is not null""")
    return [json.loads(r) for r in rows]


def running() -> list[str]:
    """Names of the tournaments played today, give or take the days the server's YouTube updates follow them: from
    DAYS_BEFORE days before the first day to DAYS_AFTER days after the last, not in the trash and with their Admin
    switch to read the broadcasts on: the tournaments of BroadcastFollowRepository.playedBetween."""
    rows = _query(f"""select t.content->>'name' from tournament.tournament t
          join tournament.competition_plan p on p.id = t.id
          left join tournament.broadcast_follow f on f.tournament_id = t.id
         where t.deleted_at is null and coalesce(f.enabled, true) and t.content->>'startsOn' is not null
           and cast(t.content->>'startsOn' as date) <= (now() at time zone '{ZONE}')::date + {DAYS_BEFORE}
           and cast(coalesce(t.content->>'endsOn', t.content->>'startsOn') as date)
               >= (now() at time zone '{ZONE}')::date - {DAYS_AFTER}
         order by cast(t.content->>'startsOn' as date), t.id""")
    return list(dict.fromkeys(rows))
