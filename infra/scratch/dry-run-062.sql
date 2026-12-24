-- Dry run of V062 on real data: ends with ROLLBACK, nothing is kept.
\set ON_ERROR_STOP on
\timing on
\pset format unaligned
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

CREATE FUNCTION pg_temp.totals() RETURNS TABLE (what text, n bigint) LANGUAGE sql AS $$
  SELECT 'teams', count(*) FROM tournament.team WHERE deleted_at IS NULL
  UNION ALL SELECT 'roster lines', count(*) FROM tournament.roster_membership WHERE deleted_at IS NULL
  UNION ALL SELECT 'roster players', count(DISTINCT (tournament_id, player_id)) FROM tournament.roster_membership WHERE deleted_at IS NULL
  UNION ALL SELECT 'series', count(*) FROM tournament.series WHERE deleted_at IS NULL
  UNION ALL SELECT 'games', count(*) FROM tournament.game WHERE deleted_at IS NULL
  UNION ALL SELECT 'publications', count(*) FROM tournament.game_publication
  UNION ALL SELECT 'plans', count(*) FROM tournament.competition_plan
  UNION ALL SELECT 'entrants', sum(jsonb_array_length(pg_temp.arr(content -> 'entrants'))) FROM tournament.competition_plan
  UNION ALL SELECT 'planned matches', sum(jsonb_array_length(pg_temp.arr(content -> 'matches'))) FROM tournament.competition_plan
  UNION ALL SELECT 'placements', sum(jsonb_array_length(pg_temp.arr(content -> 'placements'))) FROM tournament.tournament
  UNION ALL SELECT 'team pages', count(*) FROM community.page WHERE kind = 'TEAM'
  UNION ALL SELECT 'career steps draft', sum(jsonb_array_length(pg_temp.arr(content -> 'history'))) FROM community.page
  UNION ALL SELECT 'career steps live', sum(jsonb_array_length(pg_temp.arr(published_content -> 'history'))) FROM community.page
$$;
CREATE TEMP TABLE before ON COMMIT DROP AS SELECT * FROM pg_temp.totals();
CREATE TEMP TABLE member_before ON COMMIT DROP AS SELECT id, tournament_id, team_id, player_id FROM tournament.roster_membership WHERE deleted_at IS NULL;
\echo '== D0 migrations already on the server'
SELECT version, success FROM flyway_schema_history ORDER BY installed_rank DESC LIMIT 3;
\echo '== D1 the migration'
-- The rest of the teams the import of 05/11/2026 split over several pages, and the parts of five pages that belong to
-- another team (spec 04, teams that were split, 24/12/2026).

-- Names one team in place of another in everything these tournaments hold: matches, games, rosters, places, awards,
-- staff, plans and their history, published copies included. The standings inside the copies of a competition are
-- counted again when it is published next. Refuses teams that met each other there, which are two teams.
CREATE FUNCTION tournament.hand_over_events(events uuid[], source uuid, target uuid) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
    held jsonb;
    games uuid[];
    moved jsonb := '{}';
    touched integer;
BEGIN
    SELECT content INTO STRICT held FROM tournament.team WHERE id = target AND deleted_at IS NULL;
    IF EXISTS (SELECT 1 FROM tournament.series
                WHERE tournament_id = ANY (events) AND deleted_at IS NULL
                  AND (team_a_id, team_b_id) IN ((source, target), (target, source))) THEN
        RAISE EXCEPTION 'Teams % and % met in a match, so they are two teams', source, target;
    END IF;

    -- A player on both rosters of one event keeps the line of the team that stays.
    UPDATE tournament.roster_membership line
       SET deleted_at = now(), deleted_by = 'merge_team', version = version + 1, updated_at = now()
     WHERE line.team_id = source AND line.tournament_id = ANY (events) AND line.deleted_at IS NULL
       AND EXISTS (SELECT 1 FROM tournament.roster_membership other
                    WHERE other.team_id = target AND other.tournament_id = line.tournament_id
                      AND other.player_id = line.player_id AND other.deleted_at IS NULL);
    GET DIAGNOSTICS touched = ROW_COUNT;
    moved := moved || jsonb_build_object('repeatedRosterLines', touched);
    UPDATE tournament.roster_membership line
       SET team_id = target, content = jsonb_set(content, '{teamId}', to_jsonb(CAST(target AS text))),
           version = version + 1, updated_at = now()
     WHERE line.team_id = source AND line.tournament_id = ANY (events)
       AND NOT EXISTS (SELECT 1 FROM tournament.roster_membership other
                        WHERE other.team_id = target AND other.tournament_id = line.tournament_id
                          AND other.player_id = line.player_id);
    GET DIAGNOSTICS touched = ROW_COUNT;
    moved := moved || jsonb_build_object('rosterLines', touched);

    UPDATE tournament.series
       SET content = tournament.with_team_merged(content, source, target, held),
           version = version + 1, updated_at = now()
     WHERE tournament_id = ANY (events) AND source IN (team_a_id, team_b_id);
    GET DIAGNOSTICS touched = ROW_COUNT;
    moved := moved || jsonb_build_object('series', touched);

    -- The copy of a game also holds its tournament, whose staff and places may name a team that did not play the game.
    SELECT array_agg(game.id) INTO games
      FROM tournament.game game JOIN tournament.series match ON match.id = game.series_id
     WHERE match.tournament_id = ANY (events);
    UPDATE tournament.game
       SET content = tournament.with_team_merged(content, source, target, held),
           published_snapshot = tournament.with_team_merged(published_snapshot, source, target, held),
           version = version + 1, updated_at = now()
     WHERE id = ANY (games)
       AND (strpos(CAST(content AS text), CAST(source AS text)) > 0
            OR strpos(CAST(published_snapshot AS text), CAST(source AS text)) > 0);
    GET DIAGNOSTICS touched = ROW_COUNT;
    moved := moved || jsonb_build_object('games', touched);
    UPDATE tournament.game_publication
       SET snapshot = tournament.with_team_merged(snapshot, source, target, held)
     WHERE game_id = ANY (games) AND strpos(CAST(snapshot AS text), CAST(source AS text)) > 0;
    GET DIAGNOSTICS touched = ROW_COUNT;
    moved := moved || jsonb_build_object('gamePublications', touched);

    UPDATE tournament.tournament
       SET content = tournament.with_team_merged(content, source, target, held),
           version = version + 1, updated_at = now()
     WHERE id = ANY (events) AND strpos(CAST(content AS text), CAST(source AS text)) > 0;
    GET DIAGNOSTICS touched = ROW_COUNT;
    moved := moved || jsonb_build_object('tournaments', touched);

    UPDATE tournament.competition_plan
       SET content = tournament.with_team_merged(content, source, target, held),
           published_snapshot = tournament.with_team_merged(published_snapshot, source, target, held),
           version = version + 1, updated_at = now()
     WHERE id = ANY (events);
    GET DIAGNOSTICS touched = ROW_COUNT;
    moved := moved || jsonb_build_object('plans', touched);
    UPDATE tournament.plan_revision
       SET content = tournament.with_team_merged(content, source, target, held)
     WHERE tournament_id = ANY (events) AND strpos(CAST(content AS text), CAST(source AS text)) > 0;
    RETURN moved;
END
$$;

-- A career with one team's page and name in place of another's: in all of it, or only at the given tournaments. A step
-- names the team in its role ("AWC 2021", role "th talon esports") or after its event ("AWC 2021 · th talon esports").
CREATE FUNCTION community.with_career_team(document jsonb, source_page uuid, target_page uuid, source_names text[],
                                           target_name text, events uuid[]) RETURNS jsonb
LANGUAGE sql IMMUTABLE AS $$
    SELECT jsonb_set(document, '{history}', (
        SELECT jsonb_agg(CASE WHEN step.value ->> 'relatedPageId' = CAST(source_page AS text)
                               AND (events IS NULL OR CAST(step.value ->> 'tournamentId' AS uuid) = ANY (events))
                              THEN step.value || jsonb_build_object(
                                       'relatedPageId', target_page,
                                       'role', CASE WHEN lower(step.value ->> 'role') = ANY (source_names)
                                                    THEN target_name ELSE step.value ->> 'role' END,
                                       'title', coalesce((
                                           SELECT left(step.value ->> 'title', -length(source.name)) || target_name
                                             FROM unnest(source_names) AS source(name)
                                            WHERE right(lower(step.value ->> 'title'), length(source.name) + 3)
                                                  = ' · ' || source.name LIMIT 1), step.value ->> 'title'))
                              ELSE step.value END ORDER BY step.position)
          FROM jsonb_array_elements(document -> 'history') WITH ORDINALITY AS step(value, position)))
$$;

-- Points the careers of players and staff that name one team to another, drafts and published pages alike, so that the
-- page of a player and the page of the team tell the same story. Returns how many pages changed.
CREATE FUNCTION community.hand_over_careers(source uuid, target uuid, events uuid[], source_names text[])
RETURNS integer LANGUAGE plpgsql AS $$
DECLARE
    source_page uuid := (SELECT id FROM community.page WHERE kind = 'TEAM' AND entity_id = source);
    target_page uuid := (SELECT id FROM community.page WHERE kind = 'TEAM' AND entity_id = target);
    target_name text := (SELECT name FROM tournament.team WHERE id = target);
    touched integer;
BEGIN
    IF source_page IS NULL OR target_page IS NULL THEN
        RETURN 0;
    END IF;

    UPDATE community.page
       SET content = CASE WHEN strpos(CAST(content -> 'history' AS text), CAST(source_page AS text)) > 0
                          THEN community.with_career_team(content, source_page, target_page, source_names, target_name,
                                                          events) ELSE content END,
           published_content = CASE
               WHEN strpos(CAST(published_content -> 'history' AS text), CAST(source_page AS text)) > 0
               THEN community.with_career_team(published_content, source_page, target_page, source_names, target_name,
                                               events) ELSE published_content END,
           version = version + 1
     WHERE strpos(CAST(content -> 'history' AS text), CAST(source_page AS text)) > 0
        OR strpos(CAST(published_content -> 'history' AS text), CAST(source_page AS text)) > 0;
    GET DIAGNOSTICS touched = ROW_COUNT;
    RETURN touched;
END
$$;

-- As before (V058), with the tournaments and the careers handed over by the functions above. The team that stays also
-- takes the short name, country, region and logos of the duplicate where it has none of its own.
CREATE OR REPLACE FUNCTION tournament.merge_team(duplicate uuid, kept uuid) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
    source tournament.team;
    target tournament.team;
    events uuid[];
    moved jsonb;
BEGIN
    SELECT * INTO source FROM tournament.team WHERE id = duplicate AND deleted_at IS NULL FOR UPDATE;
    SELECT * INTO target FROM tournament.team WHERE id = kept AND deleted_at IS NULL FOR UPDATE;
    IF source.id IS NULL OR target.id IS NULL OR duplicate = kept THEN
        RETURN NULL;
    END IF;

    UPDATE tournament.team
       SET content = content || (
               SELECT coalesce(jsonb_object_agg(field.name, source.content -> field.name), '{}')
                 FROM unnest(ARRAY['shortName', 'country', 'region', 'logoUrl', 'logoDarkUrl']) AS field(name)
                WHERE nullif(target.content ->> field.name, '') IS NULL
                  AND nullif(source.content ->> field.name, '') IS NOT NULL
                  AND (field.name <> 'logoDarkUrl' OR nullif(target.content ->> 'logoUrl', '') IS NULL))
               || jsonb_build_object('aliases', (
               SELECT coalesce(jsonb_agg(alias.name ORDER BY alias.position), '[]')
                 FROM (SELECT DISTINCT ON (lower(said.name)) said.name, said.position
                         FROM unnest(tournament.alias_array(target.content -> 'aliases')
                                     || ARRAY[lower(source.name), lower(source.content ->> 'shortName')]
                                     || tournament.alias_array(source.content -> 'aliases'))
                              WITH ORDINALITY AS said(name, position)
                        WHERE said.name <> '' AND lower(said.name) <> lower(target.name)
                        ORDER BY lower(said.name), said.position) alias)),
           version = version + 1, updated_at = now()
     WHERE id = kept;

    SELECT array_agg(DISTINCT event.id) INTO events
      FROM (SELECT tournament_id AS id FROM tournament.series WHERE duplicate IN (team_a_id, team_b_id)
            UNION SELECT tournament_id FROM tournament.roster_membership WHERE team_id = duplicate
            UNION SELECT id FROM tournament.tournament WHERE strpos(CAST(content AS text), CAST(duplicate AS text)) > 0
            UNION SELECT id FROM tournament.competition_plan
                   WHERE strpos(CAST(content AS text), CAST(duplicate AS text)) > 0) event;
    moved := tournament.hand_over_events(coalesce(events, '{}'), duplicate, kept)
             || jsonb_build_object('careers', community.hand_over_careers(duplicate, kept, NULL,
                                                                           ARRAY[lower(source.name)]));

    -- Who follows the duplicate follows the team, and what is about the one is about the other.
    UPDATE community.entity_follow follow SET entity_id = kept
     WHERE kind = 'TEAM' AND entity_id = duplicate
       AND NOT EXISTS (SELECT 1 FROM community.entity_follow other
                        WHERE other.kind = 'TEAM' AND other.entity_id = kept AND other.actor = follow.actor);
    UPDATE community.post_subject subject SET entity_id = kept
     WHERE kind = 'TEAM' AND entity_id = duplicate
       AND NOT EXISTS (SELECT 1 FROM community.post_subject other
                        WHERE other.kind = 'TEAM' AND other.entity_id = kept AND other.post_id = subject.post_id);

    UPDATE tournament.team
       SET deleted_at = now(), deleted_by = 'merge_team', version = version + 1, updated_at = now()
     WHERE id = duplicate;
    RETURN moved;
END
$$;

-- Eight pages kept their name in the lower case of a bracket, and "Yugen Dynasty Esports" holds the matches of Winters,
-- who also played as Winters Divine.
CREATE TEMP TABLE renamed ON COMMIT DROP AS
SELECT team.id, lower(team.name) AS old_name, page.name AS new_name
  FROM (VALUES
    ('workpoint-fighting-fish', 'Workpoint Fighting Fish'),
    ('neolution-e-sport', 'Neolution E-Sport'),
    ('neoes-national', 'NeoES National'),
    ('x132-esports', 'X132 Esports'),
    ('x-man-game', 'X-Man Game'),
    ('x-esports', 'X Esports'),
    ('nakoo-spaceship', 'Nakoo Spaceship'),
    ('wyvern-float', 'Wyvern Float'),
    ('yugen-dynasty-esports', 'Winters')
  ) AS page(code, name)
  JOIN tournament.team ON team.code = page.code AND team.deleted_at IS NULL;
UPDATE tournament.team
   SET name = renamed.new_name, content = content || jsonb_build_object('name', renamed.new_name),
       version = version + 1, updated_at = now()
  FROM renamed WHERE renamed.id = team.id;
UPDATE tournament.team
   SET content = content || '{"shortName":null,"aliases":["winters divine"]}'
 WHERE code = 'yugen-dynasty-esports';
UPDATE community.page
   SET content = content || jsonb_build_object('name', renamed.new_name), version = version + 1
  FROM renamed WHERE kind = 'TEAM' AND entity_id = renamed.id AND lower(content ->> 'name') = renamed.old_name;
SELECT new_name, community.hand_over_careers(id, id, NULL, ARRAY[old_name]) AS careers FROM renamed;

-- Two Vietnamese teams of Series B 2022 have no page: their matches stand with a Japanese and a Chinese team.
CREATE TEMP TABLE founded ON COMMIT DROP AS
SELECT CAST(page.id AS uuid) AS id, page.code, page.name
  FROM (VALUES
    ('547effe2-ce6d-4c17-a26b-51ed8b949c4a', 'wolves-esports', 'Wolves Esports', 'z9-gaming'),
    ('bbe117a7-230c-45ae-8c40-281f35c0a19e', 'wolf-esports', 'WOLF ESPORTS', 'yuwan-gaming')
  ) AS page(id, code, name, holder)
 WHERE EXISTS (SELECT 1 FROM tournament.team WHERE code = page.holder AND deleted_at IS NULL);
INSERT INTO tournament.team (id, version, code, name, content, created_at, updated_at, edited_by)
SELECT id, 0, code, name,
       jsonb_build_object('code', code, 'name', name, 'shortName', NULL, 'country', 'VN', 'region', NULL,
                          'logoUrl', NULL, 'logoDarkUrl', NULL, 'aliases', '[]', 'formerLogos', '[]'),
       now(), now(), 'V062'
  FROM founded;
INSERT INTO community.page (id, version, code, kind, entity_id, content, updated_at)
SELECT gen_random_uuid(), 0, code, 'TEAM', id, jsonb_build_object('name', name, 'country', 'VN'), now() FROM founded;

-- The parts that stand with another team, each a whole tournament of it, with the careers that tell of it.
SELECT part.source, part.event, tournament.hand_over_events(ARRAY[event.id], source.id, target.id) AS moved,
       community.hand_over_careers(source.id, target.id, ARRAY[event.id],
           ARRAY(SELECT lower(name) FROM unnest(source.name || tournament.alias_array(source.content -> 'aliases'))
                                         AS said(name))) AS careers
  FROM (VALUES
    ('z9-gaming', 'wolves-esports', 'arena-of-glory-series-b-2022-spring-hcmc-qualifier'),
    ('z9-gaming', 'wolves-esports', 'arena-of-glory-series-b-2022-spring'),
    ('z9-gaming', 'wolves-esports', 'arena-of-glory-promotion-relegation-playoffs-2022-spring'),
    ('yuwan-gaming', 'wolf-esports', 'arena-of-glory-series-b-2022-winter-hcmc-qualifier'),
    ('yuwan-gaming', 'yugen-dynasty-esports', 'aov-star-league-2025-spring'),
    ('evos-esports', 'evos-esports-th', 'road-to-awc-2021-thailand')
  ) AS part(source, target, event)
  JOIN tournament.team source ON source.code = part.source AND source.deleted_at IS NULL
  JOIN tournament.team target ON target.code = part.target AND target.deleted_at IS NULL
  JOIN tournament.tournament event ON event.code = part.event AND event.deleted_at IS NULL;

-- What is left on three pages is a Japanese and two Chinese teams, without the names of the others.
UPDATE tournament.team
   SET content = content || CAST(page.facts AS jsonb), version = version + 1, updated_at = now()
  FROM (VALUES
    ('z9-gaming', '{"country":"JP","aliases":["jp z9 gaming"]}'),
    ('yuwan-gaming', '{"country":"CN","aliases":[]}'),
    ('tt-gaming-4e930379', '{"country":"CN"}')
  ) AS page(code, facts)
 WHERE team.code = page.code AND deleted_at IS NULL;
UPDATE community.page
   SET content = page.content || jsonb_build_object('country', team.content -> 'country'), version = page.version + 1
  FROM tournament.team
 WHERE page.kind = 'TEAM' AND page.entity_id = team.id
   AND team.code IN ('z9-gaming', 'yuwan-gaming', 'tt-gaming-4e930379');

-- V058 left the careers of its six teams with the pages it emptied.
SELECT duplicate.code, community.hand_over_careers(duplicate.id, kept.id, NULL, ARRAY[lower(duplicate.name)])
  FROM (VALUES
    ('talon-esports', '94216321-ddf1-430c-9d6f-57dffed7db0e'),
    ('talon-esports', '5abeb3ee-f96a-4288-87e1-21be5b55135e'),
    ('mad-team', '2eb56e50-b7f1-4595-9a45-d86db216c3d0'),
    ('most-outstanding-player', '76a8d860-fce2-4103-bff8-1b10b938e80c'),
    ('most-outstanding-player', '3b333cd1-b0c3-4f8d-acca-d6ff1b743aee'),
    ('buriram-united-esports', '6034eb59-37cc-449f-b6d1-c952927d5f6b'),
    ('dewa-united', '6a977677-725d-4ed7-af7b-48bf30f60b95'),
    ('dewa-united', 'd49149ab-d835-4d0a-94e1-4c9dbf0720c8'),
    ('overclock-esports', '9409903d-a828-45ed-a8c2-3e33200dfbaa'),
    ('overclock-esports', '6d53da79-70dc-43ba-b0ba-720f80ae8cab')
  ) AS split(kept, duplicate)
  JOIN tournament.team kept ON kept.code = split.kept
  JOIN tournament.team duplicate ON duplicate.id = CAST(split.duplicate AS uuid);

-- The forty teams the owner had joined on 24/12/2026, each to the page that holds the rest of its history.
SELECT split.kept, split.duplicate, tournament.merge_team(duplicate.id, kept.id)
  FROM (VALUES
    ('still-moving-under-gunfire', 'smg'),
    ('still-moving-under-gunfire', 'team-smg'),
    ('neoes-national', 'neoesn'),
    ('samsung-taiwan-esports', 'samsung-taiwan'),
    ('sponsor-neolution-coolkidz', 'snck'),
    ('kog-diamond-cobra', 'kog-diamond-cobra-th'),
    ('kog-diamond-cobra', 'toyota-diamond-cobra'),
    ('nova-esports-eu', 'nova-eu'),
    ('nova-esports-latam', 'nova-latam'),
    ('exdee-gaming', 'xdg'),
    ('workpoint-fighting-fish', 'wpf'),
    ('workpoint-fighting-fish', 'wpff'),
    ('x-man-game', 'xm'),
    ('yuwan-gaming', 'yw'),
    ('mocha-zd-esports', 'mz'),
    ('akt', 'team-akt'),
    ('team-skt', 'skt'),
    ('neolution-e-sport', 'neo'),
    ('x132-esports', 'x132'),
    ('donuts-unsold-stuff-gaming', 'donuts-usg'),
    ('ag-super-play', 'ag-super-play-cn'),
    ('x-esports', 'xe'),
    ('v-gaming', 'v-gaming-vn'),
    ('youth-warrior', 'yt'),
    ('hertz-reborn', 'hertz-reborn-d7c43088'),
    ('nakoo-spaceship', 'nako-spaceship'),
    ('wyvern-float', 'webern-float'),
    ('most-outstanding-player', 'mop-team'),
    ('team-flash', 'fpt-x-flash'),
    ('ggwp-id', 'ggwp-id-id'),
    ('rex-regum-qeon-id', 'rex-regum-qeon'),
    ('game-over', 'game-over-86272401'),
    -- National teams of the world cups of 2018 and 2019
    ('team-thailand', 'thailand'),
    ('team-vietnam', 'vietnam'),
    ('team-chinese-taipei', 'chinese-taipei'),
    ('team-china', 'china'),
    ('team-korea', 'team-south-korea'),
    ('team-korea', 'south-korea'),
    ('team-indonesia', 'indonesia'),
    ('team-philippines', 'philippines'),
    ('japan-fcf29f6c', 'japan'),
    ('team-thailand-wildcard', 'thailand-wc'),
    ('vietnam-wildcard', 'vietnam-wc'),
    ('chinese-taipei-wildcard', 'chinese-taipei-wc')
  ) AS split(kept, duplicate)
  JOIN tournament.team kept ON kept.code = split.kept
  JOIN tournament.team duplicate ON duplicate.code = split.duplicate;

\timing off
\pset tuples_only on
\echo '== D2 totals: before, after'
SELECT a.what, b.n, a.n FROM pg_temp.totals() a JOIN before b USING (what);
\echo '== D3 duplicate ids left: tournament, series, game, game copy, publication, plan, plan copy, revision, roster, careers'
WITH gone AS (SELECT string_agg(CAST(dup AS text), '|') AS ids FROM joined)
SELECT (SELECT count(*) FROM tournament.tournament, gone WHERE CAST(content AS text) ~ ids), (SELECT count(*) FROM tournament.series, gone WHERE CAST(content AS text) ~ ids),
       (SELECT count(*) FROM tournament.game, gone WHERE CAST(content AS text) ~ ids), (SELECT count(*) FROM tournament.game, gone WHERE CAST(published_snapshot AS text) ~ ids),
       (SELECT count(*) FROM tournament.game_publication, gone WHERE CAST(snapshot AS text) ~ ids),
       (SELECT count(*) FROM tournament.competition_plan, gone WHERE CAST(content AS text) ~ ids), (SELECT count(*) FROM tournament.competition_plan, gone WHERE CAST(published_snapshot AS text) ~ ids),
       (SELECT count(*) FROM tournament.plan_revision, gone WHERE CAST(content AS text) ~ ids), (SELECT count(*) FROM tournament.roster_membership r JOIN joined j ON j.dup = r.team_id WHERE r.deleted_at IS NULL),
       (SELECT count(*) FROM community.page p, community.page t JOIN tournament.team x ON x.id = t.entity_id AND x.deleted_at IS NOT NULL
         WHERE t.kind = 'TEAM' AND p.id <> t.id AND (strpos(CAST(p.content AS text), CAST(t.id AS text)) > 0 OR strpos(CAST(p.published_content AS text), CAST(t.id AS text)) > 0));
\echo '== D4 plans that name a team twice: entrants, stages; matches of a team against itself'
SELECT 'entrants', p.id, e ->> 'teamId', count(*) FROM tournament.competition_plan p, jsonb_array_elements(pg_temp.arr(p.content -> 'entrants')) e GROUP BY 2, 3 HAVING count(*) > 1;
SELECT 'copy entrants', p.id, e ->> 'teamId', count(*) FROM tournament.competition_plan p, jsonb_array_elements(pg_temp.arr(p.published_snapshot -> 'plan' -> 'entrants')) e GROUP BY 2, 3 HAVING count(*) > 1;
SELECT 'stage', p.id, s ->> 'code', t, count(*) FROM tournament.competition_plan p, jsonb_array_elements(pg_temp.arr(p.content -> 'stages')) s, jsonb_array_elements_text(pg_temp.arr(s -> 'teamIds')) t GROUP BY 2, 3, 4 HAVING count(*) > 1;
SELECT 'self', count(*) FROM tournament.series WHERE team_a_id = team_b_id;
SELECT 'entrant in the trash or missing', count(*) FROM tournament.competition_plan p, jsonb_array_elements(pg_temp.arr(p.content -> 'entrants')) e LEFT JOIN tournament.team t ON CAST(t.id AS text) = e ->> 'teamId' AND t.deleted_at IS NULL WHERE t.id IS NULL;
\echo '== D5 roster lines that went away (their player is still on the kept team?)'
SELECT b.tournament_id, b.team_id, b.player_id, r.team_id, r.deleted_at IS NOT NULL FROM member_before b JOIN tournament.roster_membership r ON r.id = b.id WHERE r.deleted_at IS NOT NULL;
\echo '== D6 careers against rosters: same team, another team, no line'
SELECT c.copy, count(*) FILTER (WHERE same.ok), count(*) FILTER (WHERE same.ok IS NULL AND other.ok), count(*) FILTER (WHERE other.ok IS NULL)
  FROM community.page p CROSS JOIN LATERAL (VALUES ('draft', p.content), ('live', p.published_content)) c(copy, content), jsonb_array_elements(pg_temp.arr(c.content -> 'history')) h
  JOIN community.page tp ON CAST(tp.id AS text) = h ->> 'relatedPageId'
  LEFT JOIN LATERAL (SELECT true AS ok FROM tournament.roster_membership r WHERE CAST(r.tournament_id AS text) = h ->> 'tournamentId' AND r.player_id = p.entity_id AND r.deleted_at IS NULL AND r.team_id = tp.entity_id LIMIT 1) same ON true
  LEFT JOIN LATERAL (SELECT true AS ok FROM tournament.roster_membership r WHERE CAST(r.tournament_id AS text) = h ->> 'tournamentId' AND r.player_id = p.entity_id AND r.deleted_at IS NULL LIMIT 1) other ON true
 WHERE p.kind = 'PLAYER' AND h ->> 'tournamentId' IS NOT NULL GROUP BY c.copy;
SELECT DISTINCT p.code, tp.code, e.name FROM community.page p, jsonb_array_elements(pg_temp.arr(p.content -> 'history')) h JOIN community.page tp ON CAST(tp.id AS text) = h ->> 'relatedPageId' JOIN tournament.tournament e ON CAST(e.id AS text) = h ->> 'tournamentId'
 WHERE p.kind = 'PLAYER' AND EXISTS (SELECT 1 FROM tournament.roster_membership r WHERE r.tournament_id = e.id AND r.player_id = p.entity_id AND r.deleted_at IS NULL)
   AND NOT EXISTS (SELECT 1 FROM tournament.roster_membership r WHERE r.tournament_id = e.id AND r.player_id = p.entity_id AND r.deleted_at IS NULL AND r.team_id = tp.entity_id) ORDER BY 3, 2, 1;
\echo '== D7 career words that differ from the name of the team they lead to, for the teams touched: words, team, how many'
SELECT h ->> 'role', t.name, count(*) FROM community.page p, jsonb_array_elements(pg_temp.arr(p.content -> 'history')) h JOIN community.page tp ON CAST(tp.id AS text) = h ->> 'relatedPageId' JOIN tournament.team t ON t.id = tp.entity_id
 WHERE p.kind = 'PLAYER' AND (t.id IN (SELECT kept FROM joined) OR t.edited_by = 'V062' OR t.code IN ('yugen-dynasty-esports', 'z9-gaming', 'evos-esports-th', 'talon-esports', 'mad-team', 'buriram-united-esports', 'dewa-united', 'overclock-esports')) AND lower(h ->> 'role') <> lower(t.name) GROUP BY 1, 2 ORDER BY 2, 1;
SELECT 'words of a duplicate without a page', count(*) FROM community.page p, jsonb_array_elements(pg_temp.arr(p.content -> 'history')) h JOIN tournament.team t ON t.id IN (SELECT dup FROM joined) AND lower(t.name) = lower(h ->> 'role') WHERE h ->> 'relatedPageId' IS NULL;
\echo '== D8 the teams that stay: code, name, short, country, region, logo, aliases, events, matches, roster lines'
SELECT t.code, t.name, t.content ->> 'shortName', t.content ->> 'country', t.content ->> 'region', t.content ->> 'logoUrl' IS NOT NULL, t.content ->> 'aliases',
       (SELECT count(*) FROM tournament.competition_plan p WHERE t.id = ANY (p.entrant_team_ids)), (SELECT count(*) FROM tournament.series s WHERE t.id IN (s.team_a_id, s.team_b_id) AND s.deleted_at IS NULL), (SELECT count(*) FROM tournament.roster_membership r WHERE r.team_id = t.id AND r.deleted_at IS NULL)
  FROM tournament.team t WHERE t.id IN (SELECT kept FROM joined) OR t.edited_by = 'V062' OR t.code IN ('yugen-dynasty-esports', 'z9-gaming', 'evos-esports', 'evos-esports-th', 'tt-gaming-4e930379') ORDER BY 1;
\echo '== D9 events to publish again: id, version, name, draft differs from the copy in more than teams?'
SELECT p.id, e.name, p.published_at, p.updated_at FROM tournament.competition_plan p JOIN tournament.tournament e ON e.id = p.id
 WHERE p.published_snapshot IS NOT NULL AND EXISTS (SELECT 1 FROM tournament.team t WHERE t.id = ANY (p.entrant_team_ids)
   AND (t.id IN (SELECT kept FROM joined) OR t.edited_by = 'V062' OR t.code IN ('yugen-dynasty-esports', 'z9-gaming', 'tt-gaming-4e930379'))) AND (p.updated_at >= now() OR p.published_snapshot -> 'teams' @> '{}') ORDER BY e.starts_on;
\echo '== done'
ROLLBACK;
