-- Read only: teams that stand twice although one of them has no match or roster, and careers without a roster line.
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on
\pset fieldsep ' | '
BEGIN;
SET TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '120s';
\echo '== T1 the three teams careers lead to beside the team of the roster: code, name, country, region, logo, aliases, made, page (code, published), events, matches, roster lines, followers'
SELECT t.code, t.name, t.content ->> 'country', t.content ->> 'region', left(t.content ->> 'logoUrl', 90), t.content ->> 'aliases', t.created_at::date, t.edited_by, t.deleted_at IS NOT NULL,
       (SELECT p.code || ' published ' || coalesce(p.published_content IS NOT NULL, false) || ' ' || left(CAST(p.content AS text), 400) FROM community.page p WHERE p.kind = 'TEAM' AND p.entity_id = t.id LIMIT 1),
       (SELECT count(*) FROM tournament.competition_plan p WHERE t.id = ANY (p.entrant_team_ids)), (SELECT count(*) FROM tournament.series s WHERE t.id IN (s.team_a_id, s.team_b_id) AND s.deleted_at IS NULL),
       (SELECT count(*) FROM tournament.roster_membership r WHERE r.team_id = t.id AND r.deleted_at IS NULL), (SELECT count(*) FROM community.entity_follow f WHERE f.kind = 'TEAM' AND f.entity_id = t.id)
  FROM tournament.team t WHERE t.code IN ('xt', 'extreme-gaming', 'boom-esports-b9fbe8e1', 'boom-esports-vn', 'rex-regum-qeon-vietnam', 'rex-regum-qeon-vn') OR t.id IN (SELECT entity_id FROM community.page WHERE code IN ('extreme-gaming', 'boom-esports-vn', 'rex-regum-qeon-vn')) ORDER BY lower(t.name), 1;
\echo '== T2 live teams without a match, a roster line or a place in any event: code, name, country, aliases, page published, who else has that name or alias'
SELECT t.code, t.name, t.content ->> 'country', t.content ->> 'aliases', (SELECT p.published_content IS NOT NULL FROM community.page p WHERE p.kind = 'TEAM' AND p.entity_id = t.id LIMIT 1),
       (SELECT string_agg(o.code, ',') FROM tournament.team o WHERE o.deleted_at IS NULL AND o.id <> t.id AND (tournament.name_key(o.name) = tournament.name_key(t.name) OR lower(t.name) = ANY (tournament.alias_array(o.content -> 'aliases')) OR lower(o.name) = ANY (tournament.alias_array(t.content -> 'aliases')))),
       (SELECT count(*) FROM community.page p WHERE p.kind = 'PLAYER' AND EXISTS (SELECT 1 FROM community.page tp WHERE tp.kind = 'TEAM' AND tp.entity_id = t.id AND strpos(CAST(p.content AS text), CAST(tp.id AS text)) > 0))
  FROM tournament.team t WHERE t.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM tournament.series s WHERE t.id IN (s.team_a_id, s.team_b_id) AND s.deleted_at IS NULL)
   AND NOT EXISTS (SELECT 1 FROM tournament.roster_membership r WHERE r.team_id = t.id AND r.deleted_at IS NULL) AND NOT EXISTS (SELECT 1 FROM tournament.competition_plan p WHERE t.id = ANY (p.entrant_team_ids)) ORDER BY 1;
\echo '== T3 careers at an event without a roster line there: player page, team page, event'
SELECT p.code, tp.code, h ->> 'title', h ->> 'role' FROM community.page p, jsonb_array_elements(CASE WHEN jsonb_typeof(p.content -> 'history') = 'array' THEN p.content -> 'history' ELSE '[]' END) h LEFT JOIN community.page tp ON CAST(tp.id AS text) = h ->> 'relatedPageId'
 WHERE p.kind = 'PLAYER' AND h ->> 'tournamentId' IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tournament.roster_membership r WHERE CAST(r.tournament_id AS text) = h ->> 'tournamentId' AND r.player_id = p.entity_id AND r.deleted_at IS NULL) ORDER BY 1 LIMIT 60;
\echo '== T4 roster lines without a career step on the page of the player: how many, and by event the twenty largest'
SELECT count(*) FROM tournament.roster_membership r JOIN community.page p ON p.kind = 'PLAYER' AND p.entity_id = r.player_id WHERE r.deleted_at IS NULL AND strpos(CAST(p.content -> 'history' AS text), CAST(r.tournament_id AS text)) = 0;
SELECT e.code, count(*) FROM tournament.roster_membership r JOIN tournament.tournament e ON e.id = r.tournament_id JOIN community.page p ON p.kind = 'PLAYER' AND p.entity_id = r.player_id WHERE r.deleted_at IS NULL AND strpos(CAST(p.content -> 'history' AS text), CAST(r.tournament_id AS text)) = 0 GROUP BY 1 ORDER BY 2 DESC LIMIT 20;
\echo '== T5 one player page as an example of a career step, and pages by state'
SELECT kind, count(*), count(published_content) FROM community.page GROUP BY 1 ORDER BY 1;
SELECT jsonb_pretty(jsonb_set(p.content, '{history}', jsonb_path_query_array(p.content, '$.history[0 to 1]'))) FROM community.page p WHERE p.code = 'kaisa' OR (p.kind = 'PLAYER' AND p.code = 'kaisa-th') ORDER BY p.code LIMIT 2;
\echo '== done'
ROLLBACK;
