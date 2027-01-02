-- From 15:00 on only bosses stand in the pits: the last Dark Slayer leaves the map by 14:00. A timeline had no objective
-- for them, so a boss was recorded as the Dark Slayer, the counter to which the game's own score bar adds it. Those
-- become BOSS in the draft of each game and in its published copy.
--
-- In the winter league of Vietnam of 2026 the overlay moves its counters outwards at 15:00, from the tenth round on. What
-- the machine recorded after that second in these games was read beside the counters: every one of its 30 events, most
-- of them less than twenty seconds after 15:00. They are taken out.
--
-- The history of publications keeps what was shown at the time, and the edit time stays, since there is nothing new to
-- publish.
CREATE FUNCTION tournament.with_bosses(content jsonb, misread boolean) RETURNS jsonb
LANGUAGE sql IMMUTABLE AS $function$
    SELECT CASE WHEN jsonb_typeof(content #> '{timeline,events}') = 'array'
                THEN jsonb_set(content, '{timeline,events}', coalesce(kept.events, '[]')) ELSE content END
      FROM (SELECT jsonb_agg(CASE WHEN late AND event ->> 'objective' = 'DARK_SLAYER'
                                  THEN jsonb_set(event, '{objective}', '"BOSS"') ELSE event END ORDER BY place) AS events
              FROM jsonb_path_query(content, '$.timeline.events[*]') WITH ORDINALITY AS entry(event, place)
             CROSS JOIN LATERAL (SELECT coalesce((event ->> 'atSeconds')::int >= 900, false)) AS known(late)
             WHERE NOT (misread AND late AND event ->> 'id' ~ '^v[0-9]+$')) AS kept;
$function$;

WITH misread (id) AS (
    VALUES ('03492dad-2071-4779-9a78-a98d4324c6f6'::uuid),
           ('1fa95736-0469-47d2-ab3c-a150bb137daf'::uuid),
           ('233c70c6-6023-497a-b64e-898eb2a37afb'::uuid),
           ('2848fdd2-81ac-4e2a-8a4c-d75fd96d03cf'::uuid),
           ('387d239d-f56e-44b1-bda5-f061a772c4bc'::uuid),
           ('4f0ae817-c8e7-4123-890b-d58851d64198'::uuid),
           ('4f618883-d1aa-4a0d-a2b2-00e9858612aa'::uuid),
           ('53e6b1b6-1c18-43c9-b857-6f92df6f069d'::uuid),
           ('5bf4e7df-3059-41be-baf0-4971b29de13c'::uuid),
           ('601e2c41-54ed-462a-98e7-bb550a164756'::uuid),
           ('69bee5b7-25b3-4682-82b4-af67ed2910ce'::uuid),
           ('6f9e6945-75e8-480b-b3d4-79bd8b1636c0'::uuid),
           ('7072675d-c1a6-4dcf-9aa7-41522d8fef8d'::uuid),
           ('7623a66c-c1af-45e5-bf6b-2653b4473fc3'::uuid),
           ('76f57cb1-b918-429a-9065-39b9b4152066'::uuid),
           ('9113aeb0-7208-4003-8cd1-0ee39cfe7633'::uuid),
           ('9e0aaa82-3a22-40d5-89c6-f26750b71a2d'::uuid),
           ('a48b5956-fdae-4e20-93d3-bcafde280b76'::uuid),
           ('a9380a0a-9acc-4fb5-a2a5-3fda52d6a578'::uuid),
           ('a9a3a22a-e939-4c36-bbcd-a79285ab3183'::uuid),
           ('bfd1e6c9-6814-4740-9140-8476d9382d03'::uuid),
           ('cb59974d-e173-4355-86db-db464b1b5bda'::uuid),
           ('ce106558-f470-4a21-987f-9c6f84e79ce5'::uuid),
           ('d0b3fd1e-1459-4d4e-a49d-28f569df44e0'::uuid),
           ('dd139453-9c7e-47ca-8bb3-5de66650d9f4'::uuid),
           ('e0708e03-80c6-4850-b31f-166e00bf80de'::uuid)
), corrected AS (
    SELECT game.id, tournament.with_bosses(game.content, misread.id IS NOT NULL) AS content,
           CASE WHEN game.published_snapshot -> 'content' IS NOT NULL
                THEN jsonb_set(game.published_snapshot, '{content}',
                               tournament.with_bosses(game.published_snapshot -> 'content', misread.id IS NOT NULL))
                ELSE game.published_snapshot END AS published_snapshot
      FROM tournament.game LEFT JOIN misread USING (id)
     WHERE game.content @? '$.timeline.events[*] ? (@.atSeconds >= 900)'
        OR game.published_snapshot @? '$.content.timeline.events[*] ? (@.atSeconds >= 900)'
)
UPDATE tournament.game
   SET content = corrected.content, published_snapshot = corrected.published_snapshot, version = version + 1
  FROM corrected
 WHERE corrected.id = game.id
   AND (game.content, game.published_snapshot)
       IS DISTINCT FROM (corrected.content, corrected.published_snapshot);

DROP FUNCTION tournament.with_bosses(jsonb, boolean);
