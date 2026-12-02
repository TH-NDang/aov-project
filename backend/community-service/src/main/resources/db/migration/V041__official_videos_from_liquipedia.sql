-- Second pass over the matches whose main video was a re-stream (spec 04, main and other videos; V040 left them for
-- the editors on 01/12/2026). On 02/12/2026 the Liquipedia page of each of those tournaments was read again: the YouTube
-- links of its "Links" box, and for a tournament without one, the channels of its broadcast table. Those channels were
-- searched for the broadcast of each match.
--
-- Five tournaments get a link to the channel that carried their broadcast, once, and only when they link no address of
-- that channel yet, in the draft and in the copy of a published plan:
--   Throne of Glory 2017       the Vietnamese publisher's esports channel, which kept every game of the event;
--   AIC: Asia 2017             the global Arena of Valor channel, which streamed the group days;
--   Road to APL 2020 - ASL     the Indonesian publisher's channel, which streamed its qualifier;
--   AWC 2018 Bootcamp          "AoV Esports", the channel the publisher ran for AWC and AIC, which carries its matches;
--   RoV Major League 2017      Garena LIVE Thailand, its second channel on Liquipedia.
--
-- Seven matches and games move to that broadcast, and the re-stream they had stays first among their other videos
-- under its channel's name. Five games of Throne of Glory 2017 had no video of their own and get the channel's video of
-- that game. As in V040, a row changes only while its video is still the one the audit saw (or still none), and none of
-- them had a second recorded on its video, so no time mark moves. A record that changes moves to a new version; the
-- published copies of a game, of its series and of the plan change with it.

-- The channels to link.
CREATE TEMP TABLE broadcast_channel (tournament_id uuid, channel_id text, label text) ON COMMIT DROP;
INSERT INTO broadcast_channel (tournament_id, channel_id, label) VALUES
  ('d01bc3d9-0a8b-4330-898f-9de620e2fe4a', 'UCpnQwjzvDm1MOMtZV2zkVpA', 'YouTube'),
  ('29f416f0-3498-4c27-8d15-f0298d46fe30', 'UCgYkGvtBuY4onYm2Eh61zwQ', 'YouTube'),
  ('8efbead6-ebda-4cde-8080-c781ba24e312', 'UCBVBGNrag1o-V08vwYzoIwg', 'YouTube Garena AOV Indonesia'),
  ('a58ab98c-123f-4a0d-b586-d141267bd52e', 'UChUoghjB3Zx68mtlkxYXEzQ', 'YouTube AoV Esports'),
  ('7bc31c31-e45f-4f5d-85c5-ee9a92daf6b4', 'UCmj2NwD9ZNfjw2pYxaEuv7Q', 'YouTube Garena LIVE Thailand');

-- Whether a tournament document already links an address of the channel.
CREATE FUNCTION pg_temp.links_channel_of(document jsonb, channel_id text) RETURNS boolean
LANGUAGE sql IMMUTABLE AS $function$
    SELECT EXISTS (SELECT 1
                     FROM jsonb_array_elements(CASE WHEN jsonb_typeof(document -> 'links') = 'array'
                                                    THEN document -> 'links' ELSE '[]'::jsonb END) AS link(item)
                    WHERE position(lower(channel_id) IN lower(coalesce(link.item ->> 'url', ''))) > 0);
$function$;

-- A tournament document with a link to the channel after its other links.
CREATE FUNCTION pg_temp.with_channel(document jsonb, channel_id text, label text) RETURNS jsonb
LANGUAGE sql IMMUTABLE AS $function$
    SELECT document || jsonb_build_object('links',
               CASE WHEN jsonb_typeof(document -> 'links') = 'array' THEN document -> 'links' ELSE '[]'::jsonb END
               || jsonb_build_array(jsonb_build_object(
                      'label', label, 'url', 'https://www.youtube.com/channel/' || channel_id)));
$function$;

UPDATE tournament.tournament row
   SET content = pg_temp.with_channel(row.content, channel.channel_id, channel.label),
       version = row.version + 1
  FROM broadcast_channel channel
 WHERE row.id = channel.tournament_id
   AND NOT pg_temp.links_channel_of(row.content, channel.channel_id);

-- The tournament a published plan shows.
UPDATE tournament.competition_plan plan
   SET published_snapshot = jsonb_set(plan.published_snapshot, '{tournament}',
           pg_temp.with_channel(plan.published_snapshot -> 'tournament', channel.channel_id, channel.label))
  FROM broadcast_channel channel
 WHERE plan.id = channel.tournament_id
   AND jsonb_typeof(plan.published_snapshot -> 'tournament') = 'object'
   AND NOT pg_temp.links_channel_of(plan.published_snapshot -> 'tournament', channel.channel_id);

-- The videos to move to. A row without an old video had none; it gets the new one and no other video.
CREATE TEMP TABLE broadcast_video (kind text, id uuid, old_url text, new_url text, label text) ON COMMIT DROP;
INSERT INTO broadcast_video (kind, id, old_url, new_url, label) VALUES
-- Throne of Glory 2017, 15/07/2017: the matches and the games the Vietnamese channel kept (not game 2 of MS vs SGP).
  ('series', '31315d15-bd29-46f9-a347-0c607ffa385f', 'https://www.youtube.com/watch?v=lCR5K4yyUQY', 'https://www.youtube.com/watch?v=7Xup7-6beRI', 'Ezy傳說聯盟'),
  ('game', '7046cf5d-2a62-4237-90fb-3c1a73dc3355', NULL, 'https://www.youtube.com/watch?v=7Xup7-6beRI', NULL),
  ('game', '1eea7339-5c65-472d-b0d8-2f5f9c2928c8', NULL, 'https://www.youtube.com/watch?v=j2r92rYUwUs', NULL),
  ('series', '62ad5f16-e3d9-4ab8-95d9-b41094aaf898', 'https://www.youtube.com/watch?v=NplLZS8n34E', 'https://www.youtube.com/watch?v=x1OI6xfkQ8M', 'Ezy傳說聯盟'),
  ('game', '17c939ec-3189-4aa9-9f48-a6b82f8fce67', NULL, 'https://www.youtube.com/watch?v=x1OI6xfkQ8M', NULL),
  ('game', 'd47c0079-fb4a-4b04-a8f6-ad7d8a52c90b', NULL, 'https://www.youtube.com/watch?v=SA9pGg6x8Z0', NULL),
  ('game', 'bebbe004-24fa-4ff6-a8e7-1b519a8ce773', NULL, 'https://www.youtube.com/watch?v=Y-zlLBG6Ewc', NULL),
-- AIC: Asia 2017: "Day 1" for 23/11 and "Day 2", streamed on 24/11.
  ('series', '06cb5864-6b44-4bac-8014-b8877943b910', 'https://www.youtube.com/watch?v=61EEqDLwXd4', 'https://www.youtube.com/watch?v=NVY805Ac9Ko', 'iCal'),
  ('series', 'e1a675ca-62a5-4ec5-9f07-078d764571dc', 'https://www.youtube.com/watch?v=d0sQsT1qOs8', 'https://www.youtube.com/watch?v=pgR1ST6GCjQ', 'Zaneva'),
  ('series', 'faa8e13c-5567-4b53-a747-3769c16e4746', 'https://www.youtube.com/watch?v=YErMN6_sQwI', 'https://www.youtube.com/watch?v=pgR1ST6GCjQ', 'Zaneva'),
-- AOV Star League Season 1, week 5: "ASL Season 1 #5", streamed on 01/03/2018.
  ('series', 'f009c283-8aa8-4167-9bba-66b959d01705', 'https://www.youtube.com/watch?v=nKf7ZxgdiRE', 'https://www.youtube.com/watch?v=6_iwdIAdPZQ', 'Dedy Fahtur'),
-- Road to APL 2020 - ASL, 31/05/2020: "APL Qualifier 2020 - Fight For Your Region", whose second match is ELVO vs EVOS.
  ('game', 'f9c87f60-c49c-4fae-9c35-a9fc41e552cf', 'https://www.youtube.com/watch?v=qbVpW96vmos', 'https://www.youtube.com/watch?v=IOfMyZXuhEo', 'Sugibrotv');

-- A match or a game with the official video as its main one, the re-stream first among its other videos and the
-- official video no longer among them. Content whose video is no longer the old one is returned as it is.
CREATE FUNCTION pg_temp.on_broadcast(content jsonb, old_url text, new_url text, label text) RETURNS jsonb
LANGUAGE sql IMMUTABLE AS $function$
    SELECT CASE WHEN content IS NULL OR nullif(content ->> 'sourceUrl', '') IS DISTINCT FROM old_url THEN content
                WHEN others.list = '[]'::jsonb THEN (content - 'otherVideos') || jsonb_build_object('sourceUrl', new_url)
                ELSE content || jsonb_build_object('sourceUrl', new_url, 'otherVideos', others.list)
           END
      FROM (SELECT CASE WHEN old_url IS NULL THEN '[]'::jsonb
                        ELSE jsonb_build_array(jsonb_build_object('url', old_url, 'label', label)) END
                   || coalesce((SELECT jsonb_agg(other.link)
                                  FROM jsonb_array_elements(CASE WHEN jsonb_typeof(content -> 'otherVideos') = 'array'
                                                                 THEN content -> 'otherVideos' ELSE '[]'::jsonb END)
                                       AS other(link)
                                 WHERE other.link ->> 'url' IS DISTINCT FROM old_url
                                   AND other.link ->> 'url' IS DISTINCT FROM new_url), '[]'::jsonb) AS list) others;
$function$;

-- Only rows whose video is still the one the audit saw: what changes is decided once, before anything is written.
CREATE TEMP TABLE broadcast_change ON COMMIT DROP AS
SELECT video.* FROM broadcast_video video
  JOIN tournament.series row ON video.kind = 'series' AND row.id = video.id
 WHERE nullif(row.content ->> 'sourceUrl', '') IS NOT DISTINCT FROM video.old_url
UNION ALL
SELECT video.* FROM broadcast_video video
  JOIN tournament.game row ON video.kind = 'game' AND row.id = video.id
 WHERE nullif(row.content ->> 'sourceUrl', '') IS NOT DISTINCT FROM video.old_url;

UPDATE tournament.series row
   SET content = pg_temp.on_broadcast(row.content, change.old_url, change.new_url, change.label),
       version = row.version + 1
  FROM broadcast_change change
 WHERE change.kind = 'series' AND row.id = change.id;

UPDATE tournament.game row
   SET content = pg_temp.on_broadcast(row.content, change.old_url, change.new_url, change.label),
       version = row.version + 1
  FROM broadcast_change change
 WHERE change.kind = 'game' AND row.id = change.id;

-- The frozen copy of a published game.
UPDATE tournament.game row
   SET published_snapshot = jsonb_set(row.published_snapshot, '{content}',
           pg_temp.on_broadcast(row.published_snapshot -> 'content', change.old_url, change.new_url, change.label))
  FROM broadcast_change change
 WHERE change.kind = 'game' AND row.id = change.id
   AND jsonb_typeof(row.published_snapshot -> 'content') = 'object'
   AND nullif(row.published_snapshot -> 'content' ->> 'sourceUrl', '') IS NOT DISTINCT FROM change.old_url;

-- The series each published game keeps with it.
UPDATE tournament.game row
   SET published_snapshot = jsonb_set(row.published_snapshot, '{series}',
           pg_temp.on_broadcast(row.published_snapshot -> 'series', change.old_url, change.new_url, change.label))
  FROM broadcast_change change
 WHERE change.kind = 'series' AND row.series_id = change.id
   AND jsonb_typeof(row.published_snapshot -> 'series') = 'object'
   AND row.published_snapshot -> 'series' ->> 'sourceUrl' = change.old_url;

-- The series of a published plan, kept by id. A plan holds many of them, so each is written on its own: one UPDATE
-- joined to all of them would write only one series of each plan.
DO $block$
DECLARE
    change record;
BEGIN
    FOR change IN SELECT * FROM broadcast_change WHERE kind = 'series' LOOP
        UPDATE tournament.competition_plan plan
           SET published_snapshot = jsonb_set(plan.published_snapshot, ARRAY['series', change.id::text],
                   pg_temp.on_broadcast(plan.published_snapshot -> 'series' -> change.id::text, change.old_url,
                                    change.new_url, change.label))
         WHERE plan.published_snapshot -> 'series' -> change.id::text ->> 'sourceUrl' = change.old_url;
    END LOOP;
END
$block$;
