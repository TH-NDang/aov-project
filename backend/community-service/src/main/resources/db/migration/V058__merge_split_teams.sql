-- Teams the Liquipedia import of 05/11/2026 split in two (spec 04, teams that were split, 24/12/2026). The pages of 2021
-- write one team in several ways: its name in the bracket, its name under a sponsor or behind its country in the roster.
-- Each way that matched no alias became a team of its own, so the matches of a team stood on one page, its roster on
-- another and its titles were counted apart.

-- A document that names one team in place of another. A published copy also holds the teams by their id: only the kept
-- one stays there, as it is now. The entrants of a plan, alone or inside a copy, name each team once.
CREATE FUNCTION tournament.with_team_merged(document jsonb, duplicate uuid, kept uuid, kept_content jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
    named boolean := document -> 'teams' ?| ARRAY[CAST(duplicate AS text), CAST(kept AS text)];
    path text[];
BEGIN
    document := CAST(replace(CAST(document #- ARRAY['teams', CAST(duplicate AS text)] AS text),
                             CAST(duplicate AS text), CAST(kept AS text)) AS jsonb);
    IF named THEN
        document := jsonb_set(document, ARRAY['teams', CAST(kept AS text)], kept_content);
    END IF;

    FOREACH path SLICE 1 IN ARRAY ARRAY[ARRAY['', 'entrants'], ARRAY['plan', 'entrants']] LOOP
        path := array_remove(path, '');
        IF jsonb_typeof(document #> path) = 'array' THEN
            document := jsonb_set(document, path, coalesce((
                SELECT jsonb_agg(entry.value ORDER BY entry.position)
                  FROM (SELECT value, position,
                               row_number() OVER (PARTITION BY value ->> 'teamId' ORDER BY position) AS mention
                          FROM jsonb_array_elements(document #> path) WITH ORDINALITY AS entrant(value, position)) entry
                 WHERE entry.mention = 1), '[]'));
        END IF;
    END LOOP;
    RETURN document;
END
$$;

-- Moves everything a duplicate team holds to the team that stays, published copies included, since both ids are the same
-- team; then puts the duplicate in the trash. Its names become aliases, so that the next import finds the team. The
-- standings inside the copies of a competition are counted again when it is published next. Does nothing, and returns
-- null, where either team is missing or in the trash; refuses teams that met each other, which are two teams.
CREATE FUNCTION tournament.merge_team(duplicate uuid, kept uuid) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
    source tournament.team;
    target tournament.team;
    events uuid[];
    games uuid[];
    moved jsonb := '{}';
    touched integer;
BEGIN
    SELECT * INTO source FROM tournament.team WHERE id = duplicate AND deleted_at IS NULL FOR UPDATE;
    SELECT * INTO target FROM tournament.team WHERE id = kept AND deleted_at IS NULL FOR UPDATE;
    IF source.id IS NULL OR target.id IS NULL OR duplicate = kept THEN
        RETURN NULL;
    END IF;
    IF EXISTS (SELECT 1 FROM tournament.series
                WHERE (team_a_id, team_b_id) IN ((duplicate, kept), (kept, duplicate)) AND deleted_at IS NULL) THEN
        RAISE EXCEPTION 'Teams % and % met in a match, so they are two teams', source.code, target.code;
    END IF;

    UPDATE tournament.team
       SET content = jsonb_set(content, '{aliases}', (
               SELECT coalesce(jsonb_agg(alias.name ORDER BY alias.position), '[]')
                 FROM (SELECT DISTINCT ON (lower(said.name)) said.name, said.position
                         FROM unnest(tournament.alias_array(target.content -> 'aliases')
                                     || ARRAY[lower(source.name), lower(source.content ->> 'shortName')]
                                     || tournament.alias_array(source.content -> 'aliases'))
                              WITH ORDINALITY AS said(name, position)
                        WHERE said.name <> '' AND lower(said.name) <> lower(target.name)
                        ORDER BY lower(said.name), said.position) alias)),
           version = version + 1, updated_at = now()
     WHERE id = kept
    RETURNING * INTO target;

    SELECT array_agg(DISTINCT event.id) INTO events
      FROM (SELECT tournament_id AS id FROM tournament.series WHERE duplicate IN (team_a_id, team_b_id)
            UNION SELECT tournament_id FROM tournament.roster_membership WHERE team_id = duplicate
            UNION SELECT id FROM tournament.tournament WHERE strpos(CAST(content AS text), CAST(duplicate AS text)) > 0
            UNION SELECT id FROM tournament.competition_plan
                   WHERE strpos(CAST(content AS text), CAST(duplicate AS text)) > 0) event;
    -- The copy of a game also holds its tournament, whose staff and places may name a team that did not play the game.
    SELECT array_agg(game.id) INTO games
      FROM tournament.game game LEFT JOIN tournament.series match ON match.id = game.series_id
     WHERE match.tournament_id = ANY (events)
        OR game.content @> jsonb_build_object('sides', jsonb_build_array(jsonb_build_object('teamId', duplicate)));

    -- A player on both rosters of one event keeps the line of the kept team.
    UPDATE tournament.roster_membership line
       SET deleted_at = now(), deleted_by = 'merge_team', version = version + 1, updated_at = now()
     WHERE line.team_id = duplicate AND line.deleted_at IS NULL
       AND EXISTS (SELECT 1 FROM tournament.roster_membership other
                    WHERE other.team_id = kept AND other.tournament_id = line.tournament_id
                      AND other.player_id = line.player_id);
    GET DIAGNOSTICS touched = ROW_COUNT;
    moved := moved || jsonb_build_object('repeatedRosterLines', touched);
    UPDATE tournament.roster_membership line
       SET team_id = kept, content = jsonb_set(content, '{teamId}', to_jsonb(CAST(kept AS text))),
           version = version + 1, updated_at = now()
     WHERE line.team_id = duplicate
       AND NOT EXISTS (SELECT 1 FROM tournament.roster_membership other
                        WHERE other.team_id = kept AND other.tournament_id = line.tournament_id
                          AND other.player_id = line.player_id);
    GET DIAGNOSTICS touched = ROW_COUNT;
    moved := moved || jsonb_build_object('rosterLines', touched);

    UPDATE tournament.series
       SET content = tournament.with_team_merged(content, duplicate, kept, target.content),
           version = version + 1, updated_at = now()
     WHERE duplicate IN (team_a_id, team_b_id);
    GET DIAGNOSTICS touched = ROW_COUNT;
    moved := moved || jsonb_build_object('series', touched);

    UPDATE tournament.game
       SET content = tournament.with_team_merged(content, duplicate, kept, target.content),
           published_snapshot = tournament.with_team_merged(published_snapshot, duplicate, kept, target.content),
           version = version + 1, updated_at = now()
     WHERE id = ANY (games)
       AND (strpos(CAST(content AS text), CAST(duplicate AS text)) > 0
            OR strpos(CAST(published_snapshot AS text), CAST(duplicate AS text)) > 0);
    GET DIAGNOSTICS touched = ROW_COUNT;
    moved := moved || jsonb_build_object('games', touched);
    UPDATE tournament.game_publication
       SET snapshot = tournament.with_team_merged(snapshot, duplicate, kept, target.content)
     WHERE game_id = ANY (games) AND strpos(CAST(snapshot AS text), CAST(duplicate AS text)) > 0;
    GET DIAGNOSTICS touched = ROW_COUNT;
    moved := moved || jsonb_build_object('gamePublications', touched);

    UPDATE tournament.tournament
       SET content = tournament.with_team_merged(content, duplicate, kept, target.content),
           version = version + 1, updated_at = now()
     WHERE id = ANY (events) AND strpos(CAST(content AS text), CAST(duplicate AS text)) > 0;
    GET DIAGNOSTICS touched = ROW_COUNT;
    moved := moved || jsonb_build_object('tournaments', touched);

    UPDATE tournament.competition_plan
       SET content = tournament.with_team_merged(content, duplicate, kept, target.content),
           published_snapshot = tournament.with_team_merged(published_snapshot, duplicate, kept, target.content),
           version = version + 1, updated_at = now()
     WHERE id = ANY (events);
    GET DIAGNOSTICS touched = ROW_COUNT;
    moved := moved || jsonb_build_object('plans', touched);
    UPDATE tournament.plan_revision
       SET content = tournament.with_team_merged(content, duplicate, kept, target.content)
     WHERE tournament_id = ANY (events) AND strpos(CAST(content AS text), CAST(duplicate AS text)) > 0;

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

-- The six teams the owner had joined on 24/12/2026, split at Arena of Valor World Cup 2021, RoV Pro League 2021 Winter
-- and Arena of Valor International Championship 2021. Each goes to the page that holds the rest of its history.
SELECT tournament.merge_team(CAST(split.duplicate AS uuid), CAST(split.kept AS uuid))
  FROM (VALUES
    -- Talon Esports: talon-esports-th, th-talon-esports
    (1, '94216321-ddf1-430c-9d6f-57dffed7db0e', '7593affd-1ab4-41d9-8432-9d5da5457e78'),
    (2, '5abeb3ee-f96a-4288-87e1-21be5b55135e', '7593affd-1ab4-41d9-8432-9d5da5457e78'),
    -- MAD Team: tpe-mad-team
    (3, '2eb56e50-b7f1-4595-9a45-d86db216c3d0', 'b0184bca-cd2b-43e0-9ee9-9a1428c053e4'),
    -- Most Outstanding Player: tpe-mop, tpe-most-outstanding-player
    (4, '76a8d860-fce2-4103-bff8-1b10b938e80c', 'e043d5a8-db3f-4559-bb66-969f3d4e2b1c'),
    (5, '3b333cd1-b0c3-4f8d-acca-d6ff1b743aee', 'e043d5a8-db3f-4559-bb66-969f3d4e2b1c'),
    -- Buriram United Esports: th-buriram-united
    (6, '6034eb59-37cc-449f-b6d1-c952927d5f6b', '33bce54a-3b5a-49bf-9515-a747b426fcd2'),
    -- Dewa United: dewa-united-id, id-dewa-united
    (7, '6a977677-725d-4ed7-af7b-48bf30f60b95', 'bd5883fe-45b2-4acf-93db-02a5f54aa7f1'),
    (8, 'd49149ab-d835-4d0a-94e1-4c9dbf0720c8', 'bd5883fe-45b2-4acf-93db-02a5f54aa7f1'),
    -- Overclock Esports: br-overclock-esports, br-overclock
    (9, '9409903d-a828-45ed-a8c2-3e33200dfbaa', 'c4f9deb4-d672-4f4f-b7dc-d365a8c1d25a'),
    (10, '6d53da79-70dc-43ba-b0ba-720f80ae8cab', 'c4f9deb4-d672-4f4f-b7dc-d365a8c1d25a')
  ) AS split(position, duplicate, kept)
 ORDER BY split.position;
