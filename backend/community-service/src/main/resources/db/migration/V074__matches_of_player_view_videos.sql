-- Player's-view videos know whom they follow and through which recorded match (ADR-111). "player_view" marks them, and
-- "player_match" names the player and, once it is certain, the match, its teams and the games shown, as the published
-- games name them; it is worked out again when games are published. An editor who says a video was linked wrongly takes
-- the link away for good.
ALTER TABLE community.library_video
    ADD COLUMN player_view     BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN player_match    JSONB CHECK (jsonb_typeof(player_match) = 'object'),
    ADD COLUMN match_by_editor BOOLEAN NOT NULL DEFAULT false;

UPDATE community.library_video SET player_view = true
 WHERE lower(normalize(title, NFC)) LIKE '%góc nhìn%';

-- They are a category of their own; an editor's choice of another one stays.
ALTER TABLE community.library_video DROP CONSTRAINT library_video_category_check;
ALTER TABLE community.library_video ADD CONSTRAINT library_video_category_check
    CHECK (category IN ('HIGHLIGHT', 'PLAYER_VIEW', 'GUIDE', 'HERO', 'SKIN', 'LORE', 'UPDATE', 'ESPORTS', 'EVENT',
                        'OTHER'));
UPDATE community.library_video SET category = 'PLAYER_VIEW' WHERE player_view AND NOT category_by_editor;

CREATE INDEX library_video_player_view ON community.library_video (published_at, id) WHERE player_view;
CREATE INDEX library_video_player ON community.library_video ((player_match ->> 'playerId'), published_at DESC)
    WHERE player_match IS NOT NULL;
CREATE INDEX library_video_match ON community.library_video ((player_match -> 'match' ->> 'seriesId'))
    WHERE player_match IS NOT NULL;

-- A channel can be read for its player's-view videos alone: those of the other regions put out far more than the Wiki
-- has use for, in their own languages.
ALTER TABLE community.video_channel
    ADD COLUMN scope VARCHAR(20) NOT NULL DEFAULT 'ALL' CHECK (scope IN ('ALL', 'PLAYER_VIEW'));

-- The official channels of Taiwan and Thailand, whose players meet the Vietnamese teams at international events and have
-- leagues of their own. The Indonesian and the global channel publish no such videos. Each is linked to the page of the
-- organization that names its YouTube address, where there is one.
INSERT INTO community.video_channel (id, channel_id, page_id, title, handle, locale, enabled, auto_publish,
    display_order, scope, created_at, updated_at)
SELECT CAST(channel.id AS uuid), channel.channel_id,
       (SELECT page.id FROM community.page
         WHERE page.kind = 'ORGANIZATION'
           AND page.published_content::text ~* ('youtube\.com/(channel/' || channel.channel_id || '|'
                                                || channel.handle || ')["/?]')
         ORDER BY page.published_at LIMIT 1),
       channel.title, channel.handle, channel.locale, true, true, channel.display_order, 'PLAYER_VIEW', now(), now()
  FROM (VALUES
        ('7c1e5d1a-3f0b-4c1e-9a77-0d6f1b2c4a03', 'UCeMjhoCCvujpObnt6yeZeNg', 'Garena 傳說對決', '@garenaaovtw',
         'zh-TW', 2),
        ('7c1e5d1a-3f0b-4c1e-9a77-0d6f1b2c4a04', 'UCy19QXxbCHh8qVVCbuGk-ig', 'Garena RoV Thailand', '@garenarovthai',
         'th-TH', 3)) AS channel(id, channel_id, title, handle, locale, display_order)
ON CONFLICT (channel_id) DO NOTHING;
