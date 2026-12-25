-- What the lists of published games filter, group and order by, taken out of each game's snapshot: its tournament, match,
-- day and number, whether its draft is under way, and the heroes and players who sat in it. A snapshot is large, and
-- opening all of them for every request took two to nine seconds with 19,500 games, so a handful of readers at once held
-- every connection. Kept beside the snapshot, only the games a page shows are opened. The keys are read as text, as they
-- stand in the snapshot. A game without a snapshot has none.
CREATE FUNCTION tournament.game_published_facts(snapshot jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $function$
    SELECT jsonb_build_object(
               'tournamentId', part.series -> 'tournamentId',
               'scheduledAt', part.series -> 'scheduledAt',
               'seriesId', part.content -> 'seriesId',
               'number', part.content -> 'number',
               'drafting', coalesce(part.drafting, false),
               'heroIds', jsonb_path_query_array(part.content, '$.sides[*].participants[*].hero.id'),
               'playerIds', jsonb_path_query_array(part.content, '$.sides[*].participants[*].playerId'))
      FROM jsonb_to_record(snapshot) AS part(content jsonb, series jsonb, drafting boolean);
$function$;

ALTER TABLE tournament.game
    ADD COLUMN published_facts jsonb GENERATED ALWAYS AS (tournament.game_published_facts(published_snapshot)) STORED;
