-- Read only: every roster line held by a namesake, and the line-ups that sit with the other team.
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on
\pset fieldsep ' | '
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '300s';
CREATE FUNCTION pg_temp.arr(value jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$ SELECT CASE WHEN jsonb_typeof(value) = 'array' THEN value ELSE '[]' END $$;
CREATE TEMP TABLE pair (kept_code text, dup_code text) ON COMMIT DROP;
INSERT INTO pair
SELECT split_part(line, '<', 1), unnest(string_to_array(split_part(line, '<', 2), ','))
  FROM unnest(string_to_array(
'still-moving-under-gunfire<smg,team-smg;neoes-national<neoesn;samsung-taiwan-esports<samsung-taiwan;sponsor-neolution-coolkidz<snck;kog-diamond-cobra<kog-diamond-cobra-th,toyota-diamond-cobra;nova-esports-eu<nova-eu;nova-esports-latam<nova-latam;exdee-gaming<xdg;workpoint-fighting-fish<wpf,wpff;x-man-game<xm;yuwan-gaming<yw;mocha-zd-esports<mz;akt<team-akt;team-skt<skt;neolution-e-sport<neo;x132-esports<x132;donuts-unsold-stuff-gaming<donuts-usg;ag-super-play<ag-super-play-cn;x-esports<xe;v-gaming<v-gaming-vn;youth-warrior<yt;hertz-reborn<hertz-reborn-d7c43088;nakoo-spaceship<nako-spaceship;wyvern-float<webern-float;most-outstanding-player<mop-team;team-flash<fpt-x-flash;ggwp-id<ggwp-id-id;rex-regum-qeon-id<rex-regum-qeon;game-over<game-over-86272401;team-thailand<thailand;team-vietnam<vietnam;team-chinese-taipei<chinese-taipei;team-china<china;team-korea<team-south-korea,south-korea;team-indonesia<indonesia;team-philippines<philippines;japan-fcf29f6c<japan;team-thailand-wildcard<thailand-wc;vietnam-wildcard<vietnam-wc;chinese-taipei-wildcard<chinese-taipei-wc', ';')) AS line;
CREATE TEMP TABLE joined ON COMMIT DROP AS
SELECT d.id AS dup, k.id AS kept, p.dup_code, p.kept_code
  FROM pair p LEFT JOIN tournament.team d ON d.code = p.dup_code AND d.deleted_at IS NULL
  LEFT JOIN tournament.team k ON k.code = p.kept_code AND k.deleted_at IS NULL;
CREATE TEMP TABLE odd ON COMMIT DROP AS
SELECT id FROM tournament.team
 WHERE code IN ('yugen-dynasty-esports', 'yuwan-gaming', 'z9-gaming', 'evos-esports', 'evos-esports-th', 'tt-gaming-4e930379');
CREATE TEMP TABLE seat ON COMMIT DROP AS
SELECT DISTINCT s.tournament_id AS event, coalesce(j.kept, CAST(side ->> 'teamId' AS uuid)) AS team, CAST(p ->> 'playerId' AS uuid) AS player
  FROM tournament.game g JOIN tournament.series s ON s.id = g.series_id AND s.deleted_at IS NULL
  JOIN tournament.tournament e ON e.id = s.tournament_id AND e.deleted_at IS NULL
  CROSS JOIN LATERAL jsonb_array_elements(pg_temp.arr(g.content -> 'sides')) side
  LEFT JOIN joined j ON j.dup = CAST(side ->> 'teamId' AS uuid)
  CROSS JOIN LATERAL jsonb_array_elements(pg_temp.arr(side -> 'participants')) p
 WHERE g.deleted_at IS NULL AND p ->> 'playerId' IS NOT NULL;
CREATE TEMP TABLE member ON COMMIT DROP AS
SELECT r.tournament_id AS event, coalesce(j.kept, r.team_id) AS team, r.player_id AS player, r.team_id AS was
  FROM tournament.roster_membership r JOIN tournament.tournament e ON e.id = r.tournament_id AND e.deleted_at IS NULL
  LEFT JOIN joined j ON j.dup = r.team_id WHERE r.deleted_at IS NULL;

CREATE TEMP TABLE person ON COMMIT DROP AS
SELECT p.id, p.code, p.name, tournament.name_key(p.name) AS key, p.content ->> 'country' AS country, p.content ->> 'fullName' AS full_name FROM tournament.player p WHERE p.deleted_at IS NULL;
CREATE TEMP TABLE one ON COMMIT DROP AS
SELECT DISTINCT m.event, m.team, m.player, e.name AS event_name, e.starts_on, e.ends_on, e.season_year, e.content ->> 'region' AS region, t.code AS team_code, coalesce(t.content ->> 'region', t.content ->> 'country') AS team_region, p.published_at IS NOT NULL AS live
  FROM member m JOIN tournament.tournament e ON e.id = m.event JOIN tournament.team t ON t.id = m.team LEFT JOIN tournament.competition_plan p ON p.id = e.id;
SET TRANSACTION READ ONLY;
\echo '== N1 people of these names: code, name, country, full name, roster lines, events played'
SELECT p.code, p.name, coalesce(p.country, '-'), coalesce(p.full_name, '-'), (SELECT count(*) FROM one o WHERE o.player = p.id), (SELECT count(DISTINCT s.event) FROM seat s WHERE s.player = p.id)
  FROM person p WHERE p.key IN ('nt','ace','xuan','one','smile','haru','buggy','april','goro','phoenix','red','ray','hoon','sun','noodle','sky','xiao','pika','alan','tama','pogpog','ken','joker','acapae','tuna','kaisa','zeus','miin','rabbit','kendis','qsekii') ORDER BY 1;
\echo '== N2 lines of a player whose country is not the team one, or beside a namesake: event code, live, team, team region, code, country, seated, line, twin on the roster, twin country, twin seated, twin line'
SELECT e.code, o.live, o.team_code, o.team_region, p.code, p.country, EXISTS (SELECT 1 FROM seat s WHERE s.event = o.event AND s.team = o.team AND s.player = o.player), r.content - 'status' - 'sources',
       n.code, n.country, EXISTS (SELECT 1 FROM seat s WHERE s.event = o.event AND s.team = o.team AND s.player = n.id), (SELECT content - 'status' - 'sources' FROM tournament.roster_membership x WHERE x.tournament_id = o.event AND x.player_id = n.id AND x.deleted_at IS NULL LIMIT 1)
  FROM one o JOIN person p ON p.id = o.player JOIN tournament.tournament e ON e.id = o.event
  JOIN tournament.roster_membership r ON r.tournament_id = o.event AND r.player_id = o.player AND r.deleted_at IS NULL
  LEFT JOIN LATERAL (SELECT q.* FROM person q JOIN one t ON t.player = q.id AND t.event = o.event AND t.team = o.team WHERE q.key = p.key AND q.id <> p.id LIMIT 1) n ON true
 WHERE p.key IN ('nt','ace','xuan','one','smile','haru','buggy','april','goro','phoenix','red','ray','hoon','sun','noodle','sky','xiao','pika','alan','tama','pogpog','ken','joker','acapae','tuna','kaisa','zeus','miin','rabbit','kendis','qsekii')
   AND (n.id IS NOT NULL OR p.country IS DISTINCT FROM o.team_region)
   AND (n.id IS NULL OR p.country IS DISTINCT FROM n.country OR p.id < n.id) ORDER BY 1, 3, 5;
\echo '== N3 games whose line-up stands with the other team: event code, series, game, team, own players, players of the opponent'
SELECT e.code, s.code, left(s.id::text, 8), g.game_number, t.code, count(*) FILTER (WHERE EXISTS (SELECT 1 FROM member m WHERE m.event = s.tournament_id AND m.team = x.team AND m.player = x.player)),
       string_agg(p.code || '@' || (SELECT string_agg(t2.code, ',') FROM member m JOIN tournament.team t2 ON t2.id = m.team WHERE m.event = s.tournament_id AND m.player = x.player), ' ') FILTER (WHERE NOT EXISTS (SELECT 1 FROM member m WHERE m.event = s.tournament_id AND m.team = x.team AND m.player = x.player))
  FROM tournament.game g JOIN tournament.series s ON s.id = g.series_id AND s.deleted_at IS NULL JOIN tournament.tournament e ON e.id = s.tournament_id AND e.deleted_at IS NULL
  CROSS JOIN LATERAL jsonb_array_elements(pg_temp.arr(g.content -> 'sides')) side LEFT JOIN joined j ON j.dup = CAST(side ->> 'teamId' AS uuid)
  CROSS JOIN LATERAL jsonb_array_elements(pg_temp.arr(side -> 'participants')) q
  CROSS JOIN LATERAL (SELECT coalesce(j.kept, CAST(side ->> 'teamId' AS uuid)) AS team, CAST(q ->> 'playerId' AS uuid) AS player) x
  JOIN tournament.team t ON t.id = x.team LEFT JOIN person p ON p.id = x.player
 WHERE g.deleted_at IS NULL AND x.player IS NOT NULL AND EXISTS (SELECT 1 FROM member m WHERE m.event = s.tournament_id AND m.team = x.team)
 GROUP BY e.code, s.code, s.id, g.game_number, t.code HAVING count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM member m WHERE m.event = s.tournament_id AND m.team = x.team AND m.player = x.player)) > 0
 ORDER BY 1, 2, 4, 5;
\echo '== N4 mvp and 0nef0rall beside MVP and oneforall: team, name, country, events with matches, events with a roster, places'
SELECT t.code, t.name, t.content ->> 'country', (SELECT string_agg(DISTINCT e.code, ',') FROM tournament.series s JOIN tournament.tournament e ON e.id = s.tournament_id WHERE s.deleted_at IS NULL AND t.id IN (s.team_a_id, s.team_b_id)),
       (SELECT string_agg(DISTINCT e.code, ',') FROM tournament.roster_membership r JOIN tournament.tournament e ON e.id = r.tournament_id WHERE r.deleted_at IS NULL AND r.team_id = t.id)
  FROM tournament.team t WHERE t.deleted_at IS NULL AND (t.code LIKE 'mvp%' OR t.code IN ('oneforall', '0nef0rall')) ORDER BY 1;
\echo '== done'
ROLLBACK;
