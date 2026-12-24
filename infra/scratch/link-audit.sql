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
-- every link from an event to a team: where = PLAN, MATCH, ROSTER, PLACE, AWARD, STAFF, SLOT, STAGE, SEAT
CREATE TEMP TABLE link ON COMMIT DROP AS
SELECT e.id AS event, l.place, l.team
  FROM tournament.tournament e
  CROSS JOIN LATERAL (
    SELECT 'PLAN' AS place, CAST(x ->> 'teamId' AS uuid) AS team FROM tournament.competition_plan p, jsonb_array_elements(pg_temp.arr(p.content -> 'entrants')) x WHERE p.id = e.id
    UNION ALL SELECT 'STAGE', CAST(x AS uuid) FROM tournament.competition_plan p, jsonb_array_elements(pg_temp.arr(p.content -> 'stages')) s, jsonb_array_elements_text(CASE WHEN jsonb_typeof(s -> 'teamIds') = 'array' THEN s -> 'teamIds' ELSE '[]' END) x WHERE p.id = e.id
    UNION ALL SELECT 'SLOT', CAST(x AS uuid) FROM tournament.competition_plan p, jsonb_array_elements(pg_temp.arr(p.content -> 'matches')) m, unnest(ARRAY[m -> 'a' ->> 'teamId', m -> 'b' ->> 'teamId']) x WHERE p.id = e.id
    UNION ALL SELECT 'MATCH', x FROM tournament.series s, unnest(ARRAY[s.team_a_id, s.team_b_id]) x WHERE s.tournament_id = e.id AND s.deleted_at IS NULL
    UNION ALL SELECT 'ROSTER', r.team_id FROM tournament.roster_membership r WHERE r.tournament_id = e.id AND r.deleted_at IS NULL
    UNION ALL SELECT 'PLACE', CAST(x ->> 'teamId' AS uuid) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(e.content -> 'placements') = 'array' THEN e.content -> 'placements' ELSE '[]' END) x
    UNION ALL SELECT 'AWARD', CAST(x ->> 'teamId' AS uuid) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(e.content -> 'awards') = 'array' THEN e.content -> 'awards' ELSE '[]' END) x
    UNION ALL SELECT 'STAFF', CAST(x ->> 'teamId' AS uuid) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(e.content -> 'staff') = 'array' THEN e.content -> 'staff' ELSE '[]' END) x
    UNION ALL SELECT 'SEAT', CAST(x ->> 'teamId' AS uuid) FROM tournament.series s JOIN tournament.game g ON g.series_id = s.id AND g.deleted_at IS NULL, jsonb_array_elements(pg_temp.arr(g.content -> 'sides')) x WHERE s.tournament_id = e.id AND s.deleted_at IS NULL
  ) l
 WHERE e.deleted_at IS NULL AND l.team IS NOT NULL;
-- after the merge
CREATE TEMP TABLE after_link ON COMMIT DROP AS
SELECT l.event, l.place, coalesce(j.kept, l.team) AS team, l.team AS was FROM link l LEFT JOIN joined j ON j.dup = l.team;
CREATE TEMP TABLE affected ON COMMIT DROP AS
SELECT DISTINCT event FROM link WHERE team IN (SELECT dup FROM joined UNION SELECT id FROM odd);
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
CREATE TEMP TABLE shown ON COMMIT DROP AS
SELECT p.id AS event, CAST(r ->> 'teamId' AS uuid) AS team, CAST(r ->> 'playerId' AS uuid) AS player
  FROM tournament.competition_plan p, jsonb_array_elements(pg_temp.arr(p.published_snapshot -> 'rosters')) r
 WHERE p.published_snapshot IS NOT NULL;
ANALYZE pg_temp.link; ANALYZE pg_temp.after_link; ANALYZE pg_temp.member; ANALYZE pg_temp.seat; ANALYZE pg_temp.shown;
SET TRANSACTION READ ONLY;

\echo '== S0 totals: events, published, teams, players, roster lines, matches, games, matches with players seated'
SELECT (SELECT count(*) FROM tournament.tournament WHERE deleted_at IS NULL), (SELECT count(*) FROM tournament.competition_plan WHERE published_snapshot IS NOT NULL),
       (SELECT count(*) FROM tournament.team WHERE deleted_at IS NULL), (SELECT count(*) FROM tournament.player WHERE deleted_at IS NULL),
       (SELECT count(*) FROM member), (SELECT count(*) FROM tournament.series WHERE deleted_at IS NULL), (SELECT count(*) FROM tournament.game WHERE deleted_at IS NULL),
       (SELECT count(DISTINCT (event, team)) FROM seat);
\echo '== S1 pairs that do not resolve, and pairs whose two sides share an event'
SELECT 'missing', kept_code, dup_code FROM joined WHERE dup IS NULL OR kept IS NULL;
SELECT 'both', j.dup_code, e.name, string_agg(DISTINCT l.place, ',') FILTER (WHERE l.team = j.dup), string_agg(DISTINCT l.place, ',') FILTER (WHERE l.team = j.kept)
  FROM joined j JOIN link l ON l.team IN (j.dup, j.kept) JOIN tournament.tournament e ON e.id = l.event
 GROUP BY j.dup, j.dup_code, e.id, e.name HAVING count(DISTINCT l.team) = 2 ORDER BY 2, 3;
\echo '== S2 other places that hold a duplicate id'
SELECT 'page', p.kind, p.code, p.entity_id, p.published_at IS NOT NULL, j.dup_code FROM community.page p JOIN joined j ON p.entity_id = j.dup OR strpos(CAST(p.content AS text), CAST(j.dup AS text)) > 0 OR strpos(CAST(p.published_content AS text), CAST(j.dup AS text)) > 0;
SELECT 'page of kept', count(*) FROM community.page p JOIN (SELECT DISTINCT kept FROM joined) j ON p.entity_id = j.kept AND p.kind = 'TEAM';
SELECT 'verification', v.part, e.name FROM tournament.content_verification v JOIN joined j ON v.part = 'TEAM:' || j.dup JOIN tournament.tournament e ON e.id = v.tournament_id;
SELECT 'broadcast report', count(*) FROM tournament.broadcast_follow b JOIN joined j ON strpos(CAST(b.report AS text), CAST(j.dup AS text)) > 0;
SELECT 'tier score', count(*) FROM tournament.tier_assessment b JOIN joined j ON strpos(CAST(b.score AS text), CAST(j.dup AS text)) > 0;
SELECT 'follow', kind, count(*) FROM community.entity_follow f JOIN joined j ON f.entity_id = j.dup GROUP BY kind;
SELECT 'subject', kind, count(*) FROM community.post_subject f JOIN joined j ON f.entity_id = j.dup GROUP BY kind;
\echo '== S3 ids that lead nowhere (team or player missing or in the trash), all events'
SELECT 'team', l.place, e.name, l.team, coalesce(t.name, 'missing') FROM (SELECT DISTINCT event, place, team FROM link) l JOIN tournament.tournament e ON e.id = l.event
  LEFT JOIN tournament.team t ON t.id = l.team WHERE t.id IS NULL OR t.deleted_at IS NOT NULL ORDER BY 3, 2 LIMIT 40;
SELECT 'player', x.place, e.name, x.player, coalesce(p.name, 'missing') FROM (SELECT 'ROSTER' AS place, event, player FROM member UNION SELECT 'SEAT', event, player FROM seat) x
  JOIN tournament.tournament e ON e.id = x.event LEFT JOIN tournament.player p ON p.id = x.player WHERE p.id IS NULL OR p.deleted_at IS NOT NULL ORDER BY 3 LIMIT 40;
\echo '== S4 names written without a link, all events: placements, awards (team), awards (player), plan slots with a label'
SELECT 'place', e.name, string_agg(x ->> 'place' || '=' || (x ->> 'teamName'), '; ') FROM tournament.tournament e, jsonb_array_elements(CASE WHEN jsonb_typeof(e.content -> 'placements') = 'array' THEN e.content -> 'placements' ELSE '[]' END) x
 WHERE e.deleted_at IS NULL AND x ->> 'teamId' IS NULL AND btrim(coalesce(x ->> 'teamName', '')) <> '' GROUP BY e.id, e.name ORDER BY 2;
SELECT 'award team', e.name, string_agg(DISTINCT x ->> 'teamName', '; ') FROM tournament.tournament e, jsonb_array_elements(CASE WHEN jsonb_typeof(e.content -> 'awards') = 'array' THEN e.content -> 'awards' ELSE '[]' END) x
 WHERE e.deleted_at IS NULL AND x ->> 'teamId' IS NULL AND btrim(coalesce(x ->> 'teamName', '')) <> '' GROUP BY e.id, e.name ORDER BY 2;
SELECT 'award player', e.name, string_agg(DISTINCT x ->> 'recipientName', '; ') FROM tournament.tournament e, jsonb_array_elements(CASE WHEN jsonb_typeof(e.content -> 'awards') = 'array' THEN e.content -> 'awards' ELSE '[]' END) x
 WHERE e.deleted_at IS NULL AND x ->> 'playerId' IS NULL AND btrim(coalesce(x ->> 'recipientName', '')) <> '' GROUP BY e.id, e.name ORDER BY 2;
SELECT 'slot', e.name, string_agg(DISTINCT s ->> 'label', '; ') FROM tournament.tournament e JOIN tournament.competition_plan p ON p.id = e.id, jsonb_array_elements(pg_temp.arr(p.content -> 'matches')) m, jsonb_array_elements(jsonb_build_array(m -> 'a', m -> 'b')) s
 WHERE e.deleted_at IS NULL AND s ->> 'teamId' IS NULL AND btrim(coalesce(s ->> 'label', '')) <> '' GROUP BY e.id, e.name ORDER BY 2;
\echo '== S5 played matches whose plan slot or series names no team, all events'
SELECT e.name, count(*) FROM tournament.series s JOIN tournament.tournament e ON e.id = s.tournament_id AND e.deleted_at IS NULL WHERE s.deleted_at IS NULL AND s.decided AND (s.team_a_id IS NULL OR s.team_b_id IS NULL) GROUP BY e.id, e.name ORDER BY 1;
\echo '== S6 affected events: name, published, entrants now, entrants after, teams with matches after, of those without a roster now, after, names without roster after, roster but no match after'
WITH now_play AS (SELECT DISTINCT event, team FROM link WHERE place = 'MATCH'), now_rost AS (SELECT DISTINCT event, team FROM link WHERE place = 'ROSTER'),
     play AS (SELECT DISTINCT event, team FROM after_link WHERE place = 'MATCH'), rost AS (SELECT DISTINCT event, team FROM after_link WHERE place = 'ROSTER')
SELECT e.name, p.published_at IS NOT NULL,
       (SELECT count(DISTINCT team) FROM link WHERE event = e.id AND place = 'PLAN'), (SELECT count(DISTINCT team) FROM after_link WHERE event = e.id AND place = 'PLAN'),
       (SELECT count(*) FROM play WHERE event = e.id),
       (SELECT count(*) FROM now_play n WHERE event = e.id AND NOT EXISTS (SELECT 1 FROM now_rost r WHERE r.event = n.event AND r.team = n.team)),
       (SELECT count(*) FROM play n WHERE event = e.id AND NOT EXISTS (SELECT 1 FROM rost r WHERE r.event = n.event AND r.team = n.team)),
       (SELECT string_agg(t.code, ',') FROM play n JOIN tournament.team t ON t.id = n.team WHERE event = e.id AND NOT EXISTS (SELECT 1 FROM rost r WHERE r.event = n.event AND r.team = n.team)),
       (SELECT string_agg(t.code, ',') FROM rost n JOIN tournament.team t ON t.id = n.team WHERE event = e.id AND NOT EXISTS (SELECT 1 FROM play r WHERE r.event = n.event AND r.team = n.team))
  FROM affected a JOIN tournament.tournament e ON e.id = a.event LEFT JOIN tournament.competition_plan p ON p.id = e.id ORDER BY e.starts_on, e.name;
\echo '== S7 every event together, after: teams that played, of those with a roster, without; then the events with some rosters and some without'
WITH play AS (SELECT DISTINCT event, team FROM after_link WHERE place = 'MATCH'), rost AS (SELECT DISTINCT event, team FROM after_link WHERE place = 'ROSTER'),
     each AS (SELECT p.event, p.team, r.team IS NOT NULL AS has FROM play p LEFT JOIN rost r USING (event, team))
SELECT 'all', count(*), count(*) FILTER (WHERE has), count(*) FILTER (WHERE NOT has), count(DISTINCT event), (SELECT count(*) FROM (SELECT event FROM each GROUP BY event HAVING NOT bool_or(has)) none) FROM each;
WITH play AS (SELECT DISTINCT event, team FROM after_link WHERE place = 'MATCH'), rost AS (SELECT DISTINCT event, team FROM after_link WHERE place = 'ROSTER'),
     each AS (SELECT p.event, p.team, r.team IS NOT NULL AS has FROM play p LEFT JOIN rost r USING (event, team))
SELECT 'part', e.name, count(*) FILTER (WHERE has), count(*) FILTER (WHERE NOT has), string_agg(t.code, ',') FILTER (WHERE NOT has)
  FROM each JOIN tournament.tournament e ON e.id = each.event JOIN tournament.team t ON t.id = each.team
 WHERE each.event NOT IN (SELECT event FROM affected) GROUP BY e.id, e.name HAVING bool_or(has) AND NOT bool_and(has) ORDER BY min(e.starts_on);
\echo '== S8 players seated in a game without a roster line of that team in that event, after: event, team, players'
SELECT e.name, t.code, string_agg(coalesce(p.name, 'missing'), ',') FROM seat s JOIN tournament.tournament e ON e.id = s.event LEFT JOIN tournament.team t ON t.id = s.team LEFT JOIN tournament.player p ON p.id = s.player
 WHERE NOT EXISTS (SELECT 1 FROM member m WHERE m.event = s.event AND m.team = s.team AND m.player = s.player) GROUP BY e.id, e.name, t.code ORDER BY 1, 2 LIMIT 60;
\echo '== S9 players on two teams of one event, after'
SELECT e.name, p.name, string_agg(DISTINCT t.code, ',') FROM member m JOIN tournament.tournament e ON e.id = m.event JOIN tournament.player p ON p.id = m.player JOIN tournament.team t ON t.id = m.team
 GROUP BY e.id, e.name, p.id, p.name HAVING count(DISTINCT m.team) > 1 ORDER BY 1, 2 LIMIT 60;
\echo '== S10 published copy against the draft: roster lines only in the draft, only in the copy, by event'
SELECT e.name, (SELECT count(*) FROM member m WHERE m.event = e.id AND NOT EXISTS (SELECT 1 FROM shown s WHERE s.event = m.event AND s.team = m.was AND s.player = m.player)),
       (SELECT count(*) FROM shown s WHERE s.event = e.id AND NOT EXISTS (SELECT 1 FROM member m WHERE m.event = s.event AND m.was = s.team AND m.player = s.player))
  FROM tournament.tournament e JOIN tournament.competition_plan p ON p.id = e.id AND p.published_snapshot IS NOT NULL
 WHERE e.deleted_at IS NULL AND ((SELECT count(*) FROM member m WHERE m.event = e.id) <> (SELECT count(*) FROM shown s WHERE s.event = e.id)
    OR EXISTS (SELECT 1 FROM member m WHERE m.event = e.id AND NOT EXISTS (SELECT 1 FROM shown s WHERE s.event = m.event AND s.team = m.was AND s.player = m.player))) ORDER BY 1;
\echo '== S11 roster lines whose team is not an entrant of the plan, by event'
SELECT e.name, string_agg(DISTINCT t.code, ',') FROM (SELECT DISTINCT event, team FROM link WHERE place IN ('ROSTER', 'MATCH')) l JOIN tournament.tournament e ON e.id = l.event JOIN tournament.team t ON t.id = l.team
 WHERE NOT EXISTS (SELECT 1 FROM link x WHERE x.event = l.event AND x.team = l.team AND x.place = 'PLAN') GROUP BY e.id, e.name ORDER BY 1;
\echo '== S12 published copy lacks the page data of a player or team it names'
SELECT e.name, count(*) FROM shown s JOIN tournament.competition_plan p ON p.id = s.event JOIN tournament.tournament e ON e.id = s.event
 WHERE NOT (p.published_snapshot -> 'players' ? CAST(s.player AS text)) OR NOT (p.published_snapshot -> 'teams' ? CAST(s.team AS text)) GROUP BY e.id, e.name;
\echo '== S13 team pages of the community: page without a team, player pages without a player'
SELECT p.kind, count(*), count(*) FILTER (WHERE p.entity_id IS NULL), count(*) FILTER (WHERE p.entity_id IS NOT NULL AND t.id IS NULL AND l.id IS NULL)
  FROM community.page p LEFT JOIN tournament.team t ON t.id = p.entity_id AND t.deleted_at IS NULL LEFT JOIN tournament.player l ON l.id = p.entity_id AND l.deleted_at IS NULL WHERE p.kind IN ('TEAM', 'PLAYER') GROUP BY p.kind;
\echo '== S14 the six teams of the misplaced parts: code, name, short, country, region, aliases, events with what'
SELECT t.code, t.id, t.name, t.content ->> 'shortName', t.content ->> 'country', t.content ->> 'region', t.content ->> 'aliases', (SELECT string_agg(x.name || ' [' || x.places || ']', '; ') FROM (SELECT e.name, string_agg(DISTINCT l.place, ',') AS places FROM link l JOIN tournament.tournament e ON e.id = l.event WHERE l.team = t.id GROUP BY e.id, e.name ORDER BY e.name) x)
  FROM tournament.team t JOIN odd o ON o.id = t.id;
\echo '== done'
ROLLBACK;
