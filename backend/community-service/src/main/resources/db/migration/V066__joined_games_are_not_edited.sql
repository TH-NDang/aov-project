-- Joining teams (V058, V062) rewrites the draft of a game together with its published copy, so nothing is left to publish,
-- but it also set the time of the last edit, by which Admin tells the games edited after their publication. The time goes
-- back to that of the publication where the draft is what readers see. Only the season and the patch may differ, which
-- publishing fills in, and Admin allows the same two seconds.
UPDATE tournament.game
   SET updated_at = published_at
 WHERE published_at IS NOT NULL AND updated_at > published_at + interval '2 seconds'
   AND content - ARRAY['seasonId', 'patchVariantId']
       = (published_snapshot -> 'content') - ARRAY['seasonId', 'patchVariantId'];

-- As before (V062), without that time for the games.
CREATE OR REPLACE FUNCTION tournament.hand_over_events(events uuid[], source uuid, target uuid) RETURNS jsonb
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
           version = version + 1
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
