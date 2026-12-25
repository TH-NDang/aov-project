-- How much of each part a game holds, so the share Admin shows of a tournament grows with every seat recorded instead of
-- only once a part is whole (the owner's question of 2026-12-23: few tournaments came near 100%). In order: the seats
-- that name a hero, the bans of the first and of the second side, the seats with a player, a spell, emblems, arcana and
-- items (as V050 counted them), then 1 or 0 for a winner, a duration, an MVP and a video of the game's own. How many bans
-- a game should have depends on its tournament and match, so the count query weighs these (see the tournament list
-- section of spec 04). This replaces V050's whole parts, which nothing else read.
CREATE FUNCTION tournament.game_recorded_seats(content jsonb) RETURNS smallint[]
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
                 CASE WHEN content ->> 'sourceUrl' ~ '\S' THEN 1 ELSE 0 END]::smallint[]
      FROM seat, ban;
$function$;

ALTER TABLE tournament.game DROP COLUMN recorded_parts;

DROP FUNCTION tournament.game_recorded_parts(jsonb);

ALTER TABLE tournament.game
    ADD COLUMN recorded_seats smallint[] GENERATED ALWAYS AS (tournament.game_recorded_seats(content)) STORED;
