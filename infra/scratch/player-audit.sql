-- Read only: how teams, players and tournaments link to each other, as they stand and as they would after the merge.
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
\echo '== R1 two players of one name in one team of one event: event, live, team, players (code, country), seated'
SELECT o.event_name, o.live, o.team_code, string_agg(p.code || ':' || p.name || ':' || coalesce(p.country, '-') || ':' || CASE WHEN EXISTS (SELECT 1 FROM seat s WHERE s.event = o.event AND s.team = o.team AND s.player = o.player) THEN 'played' ELSE '-' END, ', ' ORDER BY p.code)
  FROM one o JOIN person p ON p.id = o.player GROUP BY o.event, o.event_name, o.live, o.team, o.team_code, p.key, o.starts_on HAVING count(*) > 1 ORDER BY o.starts_on, 1, 3;
\echo '== R2 one player on teams of two events that overlap in time: player, country, events and teams'
SELECT p.code, p.country, a.event_name || ' @' || a.team_code, b.event_name || ' @' || b.team_code
  FROM one a JOIN one b ON a.player = b.player AND a.event < b.event AND a.team <> b.team AND a.starts_on <= b.ends_on AND b.starts_on <= a.ends_on JOIN person p ON p.id = a.player
 WHERE a.live AND b.live ORDER BY 1 LIMIT 150;
\echo '== R3 one player with teams of three or more regions: player, country, region: teams'
SELECT p.code, p.country, string_agg(x.team_region || '=' || x.teams, ' ; ' ORDER BY x.team_region)
  FROM (SELECT player, team_region, string_agg(DISTINCT team_code, ',') AS teams FROM one WHERE team_region IS NOT NULL GROUP BY player, team_region) x JOIN person p ON p.id = x.player
 GROUP BY p.id, p.code, p.country HAVING count(*) > 2 ORDER BY 1;
\echo '== R4 a player whose country is not that of the team while a namesake of the team country exists: event, team, player, namesake'
SELECT o.team_code, string_agg(DISTINCT o.event_name, '; '), p.code || ':' || p.country, string_agg(DISTINCT n.code || ':' || n.country, ',')
  FROM one o JOIN person p ON p.id = o.player JOIN person n ON n.key = p.key AND n.id <> p.id AND n.country = o.team_region
 WHERE p.country IS NOT NULL AND o.team_region IS NOT NULL AND p.country <> o.team_region GROUP BY o.team_code, p.code, p.country ORDER BY 1, 3 LIMIT 120;
\echo '== R5 seated without a roster line: event, team, player code, country, namesake on that roster'
SELECT e.name, t.code, p.code, p.country, (SELECT string_agg(n.code, ',') FROM member m JOIN person n ON n.id = m.player WHERE m.event = s.event AND m.team = s.team AND n.key = p.key),
       (SELECT string_agg(DISTINCT o.team_code || '/' || o.event_name, '; ') FROM one o WHERE o.player = s.player AND o.starts_on BETWEEN e.starts_on - 200 AND e.starts_on + 200)
  FROM seat s JOIN tournament.tournament e ON e.id = s.event JOIN tournament.team t ON t.id = s.team LEFT JOIN person p ON p.id = s.player
 WHERE NOT EXISTS (SELECT 1 FROM member m WHERE m.event = s.event AND m.team = s.team AND m.player = s.player) ORDER BY 1, 2, 3;
\echo '== R6 best players of matches and award winners who are on no roster of that event'
SELECT 'series', e.name, p.code, count(*) FROM tournament.series s JOIN tournament.tournament e ON e.id = s.tournament_id AND e.deleted_at IS NULL LEFT JOIN person p ON p.id = CAST(s.content ->> 'mvpPlayerId' AS uuid)
 WHERE s.deleted_at IS NULL AND s.content ->> 'mvpPlayerId' IS NOT NULL AND NOT EXISTS (SELECT 1 FROM member m WHERE m.event = s.tournament_id AND m.player = CAST(s.content ->> 'mvpPlayerId' AS uuid)) GROUP BY 2, 3 ORDER BY 2, 3 LIMIT 60;
SELECT 'award', e.name, p.code, string_agg(DISTINCT x ->> 'title', '; ') FROM tournament.tournament e, jsonb_array_elements(pg_temp.arr(e.content -> 'awards')) x LEFT JOIN person p ON p.id = CAST(x ->> 'playerId' AS uuid)
 WHERE e.deleted_at IS NULL AND x ->> 'playerId' IS NOT NULL AND NOT EXISTS (SELECT 1 FROM member m WHERE m.event = e.id AND m.player = CAST(x ->> 'playerId' AS uuid)) GROUP BY 2, 3 ORDER BY 2, 3 LIMIT 60;
\echo '== R7 rosters that are not entrants or share four players: who they are'
SELECT o.event_name, o.live, o.team_code, string_agg(p.name, ',' ORDER BY p.name) FROM one o JOIN person p ON p.id = o.player
 WHERE (o.event_name, o.team_code) IN (('AOV Star League Season 4', 'akt'), ('AOV Star League Season 4', 'xcn-gaming'), ('AOV Star League Spring 2023', 'archangel'), ('AOV Star League Spring 2023', 'kagendra'),
   ('Arena of Valor World Cup 2019', 'team-china'), ('Arena of Valor World Cup 2019', 'x-man-game'), ('Arena of Valor International Championship: Asia 2017', 'mvp'), ('Garena Challenger Series Spring 2020', 'still-moving-under-gunfire'),
   ('Garena Challenger Series Spring 2020', 'wanin-flash-wolves'), ('Arena of Valor Premier League 2026', 'one-star-esports-nu'), ('Arena of Valor Premier League 2026', 'saigon-phantom-ladies'), ('Arena of Valor Premier League 2026', 'team-mazz'),
   ('Đấu Trường Danh Vọng Series B Mùa Xuân 2021', 'b2f-gaming'), ('Đấu Trường Danh Vọng Series B Mùa Xuân 2021', 'heavy'), ('Đấu Trường Danh Vọng Series B Mùa Xuân 2021', 'dead-of-shadow')) GROUP BY 1, 2, 3 ORDER BY 1, 3;
\echo '== R8 total players of 41 duplicate events by team: roster lines that move'
SELECT count(*) FROM tournament.roster_membership r JOIN joined j ON j.dup = r.team_id WHERE r.deleted_at IS NULL;
\echo '== done'
ROLLBACK;
