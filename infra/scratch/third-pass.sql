-- Read only: the people behind the last wrong names on rosters, with every line they hold, drafts included.
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on
\pset fieldsep ' | '
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '120s';
\echo '== P1 records: code, name, country, full name, aliases, profile page, roster lines (event @ team)'
SELECT p.code, p.name, coalesce(p.content ->> 'country', '-'), coalesce(p.content ->> 'fullName', '-'), p.content -> 'aliases', (p.deleted_at IS NOT NULL),
       (SELECT string_agg(e.code || ' @ ' || t.code || coalesce(' as ' || (r.content ->> 'shownName'), ''), '; ' ORDER BY e.starts_on) FROM tournament.roster_membership r JOIN tournament.tournament e ON e.id = r.tournament_id JOIN tournament.team t ON t.id = r.team_id
         WHERE r.player_id = p.id AND r.deleted_at IS NULL)
  FROM tournament.player p
 WHERE regexp_replace(p.code, '-([a-z]{2}|[0-9a-f]{8})$', '') IN ('teo', 'bear', 'momo', 'ko', 'justin', 'bai', 'black', 'chigiri', 'myra', 'ethan', 'kendis', 'tuna', 'qsekii', 'one', 'zeus', 'joker', 'goro', 'rabbit', 'haru', 'pungi', 'pungii', 'rainny', 'apipp', 'blazes', 'cheri', 'sun', 'nailiu', 'zhan', 'zhenzhe', 'yuxiang', 'weiz', 'kawhi', 'xnnx', 'abao', 'jun', 'junjie', 't43', 'falah')
 ORDER BY 1;
\echo '== P2 rosters that hold a line in the draft but not in the published copy: event, team, players'
SELECT e.code, t.code, string_agg(pl.code, ',' ORDER BY pl.code)
  FROM tournament.roster_membership r JOIN tournament.tournament e ON e.id = r.tournament_id AND e.deleted_at IS NULL JOIN tournament.competition_plan c ON c.id = e.id AND c.published_at IS NOT NULL
  JOIN tournament.team t ON t.id = r.team_id JOIN tournament.player pl ON pl.id = r.player_id
 WHERE r.deleted_at IS NULL AND strpos(CAST(c.published_snapshot -> 'rosters' AS text), CAST(r.player_id AS text)) = 0 GROUP BY 1, 2 ORDER BY 1, 2;
\echo '== done'
ROLLBACK;
