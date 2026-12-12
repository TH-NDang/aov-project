-- The parts of a game that are whole, by the bounds of Admin's recording screen: the result once the winner and the
-- duration are known, the picks once ten seats name a hero and eight bans are named, the players, spells, enchantments,
-- arcana and items once all ten seats have them, the MVP once one is chosen. Admin's list of tournaments counts these
-- for every game; read from the content each time, that took seconds, so each game keeps them beside its content.
CREATE FUNCTION tournament.game_recorded_parts(content jsonb) RETURNS text[]
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $function$
    WITH side AS (
        SELECT side
          FROM jsonb_array_elements(CASE WHEN jsonb_typeof(content -> 'sides') = 'array'
                                         THEN content -> 'sides' ELSE '[]'::jsonb END) AS entry(side)),
    seat AS (
        SELECT count(*) FILTER (WHERE seat -> 'hero' ->> 'id' IS NOT NULL
                                   OR seat -> 'hero' ->> 'name' ~ '\S') AS heroes,
               count(seat ->> 'playerId') AS players,
               count(*) FILTER (WHERE seat -> 'spell' ->> 'id' IS NOT NULL
                                   OR seat -> 'spell' ->> 'name' ~ '\S') AS spells,
               count(*) FILTER (WHERE seat -> 'enchantments' ->> 'status' <> 'UNKNOWN') AS enchantments,
               count(*) FILTER (WHERE seat -> 'arcana' ->> 'status' <> 'UNKNOWN') AS arcana,
               count(*) FILTER (WHERE seat -> 'build' -> 0 IS NOT NULL
                                   OR seat -> 'equipmentSnapshots' -> 0 IS NOT NULL) AS items
          FROM side
         CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(side -> 'participants') = 'array'
                                                     THEN side -> 'participants' ELSE '[]'::jsonb END) AS entry(seat)),
    ban AS (
        SELECT count(*) AS bans
          FROM side
         CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(side -> 'bans') = 'array'
                                                     THEN side -> 'bans' ELSE '[]'::jsonb END) AS entry(ban)
         WHERE ban ->> 'id' IS NOT NULL OR ban ->> 'name' ~ '\S')
    SELECT array_remove(ARRAY[
               CASE WHEN content ->> 'winner' IS NOT NULL AND content ->> 'durationSeconds' IS NOT NULL THEN 'result' END,
               CASE WHEN seat.heroes >= 10 AND ban.bans >= 8 THEN 'picks' END,
               CASE WHEN seat.players >= 10 THEN 'players' END,
               CASE WHEN content ->> 'mvpPlayerId' IS NOT NULL THEN 'mvp' END,
               CASE WHEN seat.spells >= 10 THEN 'spells' END,
               CASE WHEN seat.enchantments >= 10 THEN 'enchantments' END,
               CASE WHEN seat.arcana >= 10 THEN 'arcana' END,
               CASE WHEN seat.items >= 10 THEN 'items' END], NULL)
      FROM seat, ban;
$function$;

ALTER TABLE tournament.game
    ADD COLUMN recorded_parts text[] GENERATED ALWAYS AS (tournament.game_recorded_parts(content)) STORED;
