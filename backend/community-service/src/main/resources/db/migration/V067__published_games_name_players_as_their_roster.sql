-- The names players went by in a tournament came with the merge of the profiles of one person (spec 04, 24/12/2026),
-- after many games had been published. Such a game shows today's nickname until it is published again. Its published copy
-- takes the names now, as publishing would: from the roster line of the team the player sat for. The history of
-- publications keeps what was shown at the time, and the edit time stays, since there is nothing new to publish.
UPDATE tournament.game
   SET published_snapshot = jsonb_set(published_snapshot, '{shownNames}',
                                      coalesce(published_snapshot -> 'shownNames', '{}') || named.names),
       version = version + 1
  FROM (SELECT published.id, jsonb_object_agg(line.player_id, line.content -> 'shownName') AS names
          FROM tournament.roster_membership line
          JOIN tournament.game published
            ON published.published_facts ->> 'tournamentId' = CAST(line.tournament_id AS text)
           AND jsonb_exists(published.published_facts -> 'playerIds', CAST(line.player_id AS text))
         CROSS JOIN LATERAL jsonb_array_elements(published.published_snapshot -> 'content' -> 'sides') AS side
         WHERE line.deleted_at IS NULL AND line.content ->> 'shownName' IS NOT NULL
           AND side ->> 'teamId' = CAST(line.team_id AS text)
           AND side -> 'participants' @> jsonb_build_array(jsonb_build_object('playerId', line.player_id))
         GROUP BY published.id) AS named
 WHERE named.id = game.id
   AND NOT coalesce(published_snapshot -> 'shownNames', '{}') @> named.names;
