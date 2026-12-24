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

CREATE TEMP TABLE gone_page ON COMMIT DROP AS
SELECT p.id, p.code, p.entity_id, t.deleted_at IS NOT NULL AS trashed FROM community.page p JOIN tournament.team t ON t.id = p.entity_id
 WHERE p.kind = 'TEAM' AND (t.deleted_at IS NOT NULL OR t.id IN (SELECT dup FROM joined));
CREATE TEMP TABLE said ON COMMIT DROP AS
SELECT p.id, p.kind, p.code, p.entity_id, c.copy, CAST(h ->> 'relatedPageId' AS uuid) AS team_page, CAST(h ->> 'tournamentId' AS uuid) AS event, h ->> 'title' AS title
  FROM community.page p CROSS JOIN LATERAL (VALUES ('draft', p.content), ('live', p.published_content)) c(copy, content), jsonb_array_elements(pg_temp.arr(c.content -> 'history')) h
 WHERE p.kind IN ('PLAYER', 'PERSON', 'TEAM');
CREATE TEMP TABLE listed ON COMMIT DROP AS
SELECT p.id, p.code, p.entity_id AS team, c.copy, CAST(m ->> 'pageId' AS uuid) AS member_page, m ->> 'name' AS name
  FROM community.page p CROSS JOIN LATERAL (VALUES ('draft', p.content), ('live', p.published_content)) c(copy, content), jsonb_array_elements(pg_temp.arr(c.content -> 'roster')) m
 WHERE p.kind = 'TEAM';
SET TRANSACTION READ ONLY;
\echo '== P1 pages: kind, all, published'
SELECT kind, count(*), count(published_content) FROM community.page GROUP BY kind ORDER BY 1;
\echo '== P2 careers that name the page of a team in the trash or of a duplicate: page kind, copy, team page, how many'
SELECT s.kind, s.copy, g.code, g.trashed, count(*), string_agg(DISTINCT s.code, ',') FROM said s JOIN gone_page g ON g.id = s.team_page GROUP BY 1, 2, 3, 4 ORDER BY 3, 2;
\echo '== P3 careers and team rosters whose page does not exist'
SELECT 'career', s.kind, s.copy, count(*) FROM said s WHERE s.team_page IS NOT NULL AND NOT EXISTS (SELECT 1 FROM community.page p WHERE p.id = s.team_page) GROUP BY 2, 3;
SELECT 'roster', l.copy, count(*) FROM listed l WHERE l.member_page IS NOT NULL AND NOT EXISTS (SELECT 1 FROM community.page p WHERE p.id = l.member_page) GROUP BY 2;
\echo '== P4 team page rosters: copy, members, without a page link, teams; of duplicates'
SELECT copy, count(*), count(*) FILTER (WHERE member_page IS NULL), count(DISTINCT team) FROM listed GROUP BY copy;
SELECT l.code, l.copy, count(*) FROM listed l JOIN joined j ON j.dup = l.team GROUP BY 1, 2;
\echo '== P5 careers with a tournament id: how many, whose roster line there names the same team, another team, none'
SELECT s.copy, count(*), count(*) FILTER (WHERE same.id IS NOT NULL), count(*) FILTER (WHERE same.id IS NULL AND other.id IS NOT NULL), count(*) FILTER (WHERE other.id IS NULL)
  FROM said s JOIN community.page tp ON tp.id = s.team_page
  LEFT JOIN joined j ON j.dup = tp.entity_id
  LEFT JOIN LATERAL (SELECT r.id FROM tournament.roster_membership r LEFT JOIN joined k ON k.dup = r.team_id WHERE r.tournament_id = s.event AND r.player_id = s.entity_id AND r.deleted_at IS NULL AND coalesce(k.kept, r.team_id) = coalesce(j.kept, tp.entity_id) LIMIT 1) same ON true
  LEFT JOIN LATERAL (SELECT r.id FROM tournament.roster_membership r WHERE r.tournament_id = s.event AND r.player_id = s.entity_id AND r.deleted_at IS NULL LIMIT 1) other ON true
 WHERE s.kind = 'PLAYER' AND s.event IS NOT NULL GROUP BY s.copy;
SELECT s.code, tp.code, e.name, t.code FROM said s JOIN community.page tp ON tp.id = s.team_page JOIN tournament.tournament e ON e.id = s.event
  JOIN tournament.roster_membership r ON r.tournament_id = s.event AND r.player_id = s.entity_id AND r.deleted_at IS NULL JOIN tournament.team t ON t.id = r.team_id
  LEFT JOIN joined j ON j.dup = tp.entity_id LEFT JOIN joined k ON k.dup = r.team_id
 WHERE s.kind = 'PLAYER' AND s.copy = 'draft' AND coalesce(j.kept, tp.entity_id) <> coalesce(k.kept, r.team_id) ORDER BY 3, 2, 1 LIMIT 60;
\echo '== P6 events where one team has a roster and no match while another has matches and no roster, after the merge (more splits?)'
WITH play AS (SELECT DISTINCT event, team FROM after_link WHERE place = 'MATCH'), rost AS (SELECT DISTINCT event, team FROM after_link WHERE place = 'ROSTER'),
     bare AS (SELECT p.event, string_agg(t.code || ' (' || t.name || ')', ', ') AS teams, count(*) AS n FROM play p JOIN tournament.team t ON t.id = p.team WHERE NOT EXISTS (SELECT 1 FROM rost r WHERE r.event = p.event AND r.team = p.team) GROUP BY p.event),
     idle AS (SELECT p.event, string_agg(t.code || ' (' || t.name || ')', ', ') AS teams FROM rost p JOIN tournament.team t ON t.id = p.team WHERE NOT EXISTS (SELECT 1 FROM play r WHERE r.event = p.event AND r.team = p.team) GROUP BY p.event)
SELECT e.name, p.published_at IS NOT NULL, bare.n, left(bare.teams, 700), idle.teams FROM bare JOIN idle USING (event) JOIN tournament.tournament e ON e.id = event LEFT JOIN tournament.competition_plan p ON p.id = e.id ORDER BY e.starts_on;
\echo '== P7 the two pages of Diamond Cobra in the open qualifier of Thailand 2018'
SELECT s.content ->> 'stage', s.name, a.code, b.code, s.content -> 'result' ->> 'scoreA', s.content -> 'result' ->> 'scoreB' FROM tournament.series s JOIN tournament.tournament e ON e.id = s.tournament_id
  LEFT JOIN tournament.team a ON a.id = s.team_a_id LEFT JOIN tournament.team b ON b.id = s.team_b_id
 WHERE e.name = 'Arena of Valor International Championship 2018 Thailand Open Qualifier' AND s.deleted_at IS NULL
   AND (a.code IN ('kog-diamond-cobra', 'toyota-diamond-cobra', 'oneforall', 'snck', 'sponsor-neolution-coolkidz') OR b.code IN ('kog-diamond-cobra', 'toyota-diamond-cobra', 'oneforall', 'snck', 'sponsor-neolution-coolkidz')) ORDER BY 1, 2;
SELECT t.code, t.name, string_agg(p.name, ',') FROM tournament.roster_membership r JOIN tournament.tournament e ON e.id = r.tournament_id JOIN tournament.team t ON t.id = r.team_id JOIN tournament.player p ON p.id = r.player_id
 WHERE e.name = 'Arena of Valor International Championship 2018 Thailand Open Qualifier' AND r.deleted_at IS NULL AND t.code IN ('kog-diamond-cobra', 'toyota-diamond-cobra', '0nef0rall', 'sponsor-neolution-coolkidz') GROUP BY t.code, t.name;
\echo '== P8 games without a match, active roster lines whose twin on the kept team is in the trash'
SELECT count(*) FROM tournament.game WHERE series_id IS NULL;
SELECT count(*) FROM tournament.roster_membership r JOIN joined j ON j.dup = r.team_id JOIN tournament.roster_membership o ON o.team_id = j.kept AND o.tournament_id = r.tournament_id AND o.player_id = r.player_id AND o.deleted_at IS NOT NULL WHERE r.deleted_at IS NULL;
\echo '== P9 stages that name both sides of a pair, and codes the new pages need'
SELECT p.id, s ->> 'code' FROM tournament.competition_plan p, jsonb_array_elements(pg_temp.arr(p.content -> 'stages')) s JOIN joined j ON s -> 'teamIds' ? CAST(j.dup AS text) AND s -> 'teamIds' ? CAST(j.kept AS text);
SELECT code, name, deleted_at IS NOT NULL FROM tournament.team WHERE code IN ('wolves-esports', 'wolf-esports', 'winters', 'winters-divine') OR name ~* '^(wolves esports|wolf esports|winters.*|yugen.*)$';
\echo '== P10 MVP of the Asia cup 2017: the two pages'
SELECT t.code, t.name, t.content ->> 'country', t.content ->> 'aliases', (SELECT string_agg(DISTINCT e.name || ':' || l.place, '; ') FROM link l JOIN tournament.tournament e ON e.id = l.event WHERE l.team = t.id) FROM tournament.team t WHERE t.code IN ('mvp', 'mvp-ea3db5ef', 'oneforall', '0nef0rall');
\echo '== done'
ROLLBACK;
