-- Adds a thirteenth count to what a game holds: the seats whose arcana the broadcast showed (read in part or whole).
-- A seat whose arcana a broadcast did not show is marked NOT_SHOWN and still counts as recorded in the seventh. Only
-- some 2026 broadcasts show the arcana (the owner's note of 2026-12-23), so the tournament list asks a tournament for
-- its arcana only once one of its games holds arcana that were shown. The column is computed again for every game.
CREATE OR REPLACE FUNCTION tournament.game_recorded_seats(content jsonb) RETURNS smallint[]
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $function$
    WITH side AS (
        SELECT side, ordinality
          FROM jsonb_array_elements(CASE WHEN jsonb_typeof(content -> 'sides') = 'array'
                                         THEN content -> 'sides' ELSE '[]'::jsonb END)
               WITH ORDINALITY AS entry(side, ordinality)),
    seat AS (
        SELECT count(*) FILTER (WHERE seat -> 'hero' ->> 'id' IS NOT NULL
                                   OR seat -> 'hero' ->> 'name' ~ '\S') AS heroes,
               count(seat ->> 'playerId') AS players,
               count(*) FILTER (WHERE seat -> 'spell' ->> 'id' IS NOT NULL
                                   OR seat -> 'spell' ->> 'name' ~ '\S') AS spells,
               count(*) FILTER (WHERE seat -> 'enchantments' ->> 'status' <> 'UNKNOWN') AS enchantments,
               count(*) FILTER (WHERE seat -> 'arcana' ->> 'status' <> 'UNKNOWN') AS arcana,
               count(*) FILTER (WHERE seat -> 'arcana' ->> 'status' IN ('PARTIAL', 'KNOWN')) AS arcana_shown,
               count(*) FILTER (WHERE seat -> 'build' -> 0 IS NOT NULL
                                   OR seat -> 'equipmentSnapshots' -> 0 IS NOT NULL) AS items
          FROM side
         CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(side -> 'participants') = 'array'
                                                     THEN side -> 'participants' ELSE '[]'::jsonb END) AS entry(seat)),
    ban AS (
        SELECT count(*) FILTER (WHERE side.ordinality = 1) AS first,
               count(*) FILTER (WHERE side.ordinality = 2) AS second
          FROM side
         CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(side -> 'bans') = 'array'
                                                     THEN side -> 'bans' ELSE '[]'::jsonb END) AS entry(ban)
         WHERE ban ->> 'id' IS NOT NULL OR ban ->> 'name' ~ '\S')
    SELECT ARRAY[least(seat.heroes, 10), least(ban.first, 4), least(ban.second, 4), least(seat.players, 10),
                 least(seat.spells, 10), least(seat.enchantments, 10), least(seat.arcana, 10), least(seat.items, 10),
                 CASE WHEN content ->> 'winner' IS NOT NULL THEN 1 ELSE 0 END,
                 CASE WHEN content ->> 'durationSeconds' IS NOT NULL THEN 1 ELSE 0 END,
                 CASE WHEN content ->> 'mvpPlayerId' IS NOT NULL THEN 1 ELSE 0 END,
                 CASE WHEN content ->> 'sourceUrl' ~ '\S' THEN 1 ELSE 0 END,
                 least(seat.arcana_shown, 10)]::smallint[]
      FROM seat, ban;
$function$;

ALTER TABLE tournament.game
    ALTER COLUMN recorded_seats SET EXPRESSION AS (tournament.game_recorded_seats(content));
