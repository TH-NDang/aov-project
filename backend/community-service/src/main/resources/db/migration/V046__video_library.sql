-- The video library of official YouTube channels shown on the Wiki (ADR-046). A channel is read in the background: its
-- feed for new uploads, and its long-video and Shorts lists page by page for the back catalogue, from where the last
-- run stopped. Recordings of live broadcasts are kept as LIVE, hidden until an editor shows one as a long video.
CREATE TABLE community.video_channel (
    id UUID PRIMARY KEY,
    version BIGINT NOT NULL DEFAULT 0,
    channel_id VARCHAR(24) NOT NULL UNIQUE CHECK (channel_id ~ '^UC[A-Za-z0-9_-]{22}$'),
    page_id UUID REFERENCES community.page(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    handle VARCHAR(100),
    avatar_url VARCHAR(2048),
    locale VARCHAR(16) NOT NULL,
    enabled BOOLEAN NOT NULL,
    -- New uploads go on the Wiki at once; otherwise they wait as drafts.
    auto_publish BOOLEAN NOT NULL,
    display_order INT NOT NULL,
    -- Where reading each list of the back catalogue stopped; the list is done once its end was reached.
    videos_page_token VARCHAR(200),
    videos_done BOOLEAN NOT NULL DEFAULT false,
    shorts_page_token VARCHAR(200),
    shorts_done BOOLEAN NOT NULL DEFAULT false,
    facts_checked_at TIMESTAMPTZ,
    checked_at TIMESTAMPTZ,
    last_error VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE community.library_video (
    id UUID PRIMARY KEY,
    version BIGINT NOT NULL DEFAULT 0,
    channel_id UUID NOT NULL REFERENCES community.video_channel(id) ON DELETE CASCADE,
    youtube_id VARCHAR(11) NOT NULL UNIQUE CHECK (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
    form VARCHAR(10) NOT NULL CHECK (form IN ('VIDEO', 'SHORT', 'LIVE')),
    title VARCHAR(500) NOT NULL,
    published_at TIMESTAMPTZ NOT NULL,
    duration_seconds INT CHECK (duration_seconds > 0),
    view_count BIGINT CHECK (view_count >= 0),
    category VARCHAR(20) NOT NULL CHECK (category IN ('HIGHLIGHT', 'GUIDE', 'HERO', 'SKIN', 'LORE', 'UPDATE',
        'ESPORTS', 'EVENT', 'OTHER')),
    -- An editor's choice is kept when titles are read again.
    category_by_editor BOOLEAN NOT NULL DEFAULT false,
    hero_ids JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(hero_ids) = 'array'),
    heroes_by_editor BOOLEAN NOT NULL DEFAULT false,
    status VARCHAR(20) NOT NULL CHECK (status IN ('PUBLISHED', 'DRAFT', 'HIDDEN')),
    -- YouTube stopped listing the video (made private or removed): kept so it is not read again, never shown.
    gone_at TIMESTAMPTZ,
    facts_checked_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX library_video_shown ON community.library_video (form, published_at DESC, id)
    WHERE status = 'PUBLISHED' AND gone_at IS NULL;
CREATE INDEX library_video_shown_category ON community.library_video (category, published_at DESC, id)
    WHERE status = 'PUBLISHED' AND gone_at IS NULL;
CREATE INDEX library_video_heroes ON community.library_video USING GIN (hero_ids);
CREATE INDEX library_video_channel ON community.library_video (channel_id, published_at DESC);
CREATE INDEX library_video_recent_facts ON community.library_video (facts_checked_at)
    WHERE gone_at IS NULL;

-- The two official Vietnamese channels, linked to their Stream pages (by the production ids, else by code) where those
-- exist.
INSERT INTO community.video_channel (id, channel_id, page_id, title, handle, locale, enabled, auto_publish,
    display_order, created_at, updated_at)
VALUES
    ('7c1e5d1a-3f0b-4c1e-9a77-0d6f1b2c4a01', 'UCIzzawIg4eCPgZggwFzEQbQ',
     (SELECT id FROM community.page WHERE id = 'd6f420b0-7994-4e7a-9dd0-68973db3b5ac' OR code = 'garena-lien-quan-mobile'
      ORDER BY id = 'd6f420b0-7994-4e7a-9dd0-68973db3b5ac' DESC LIMIT 1), 'Garena Liên Quân Mobile',
     '@garenalienquanmobilevn', 'vi-VN', true, true, 0, now(), now()),
    ('7c1e5d1a-3f0b-4c1e-9a77-0d6f1b2c4a02', 'UCpnQwjzvDm1MOMtZV2zkVpA',
     (SELECT id FROM community.page WHERE id = 'c177fb4f-9385-4f43-bf3c-396dd90e21d1'
      OR code = 'lien-quan-mobile-esports-garena'
      ORDER BY id = 'c177fb4f-9385-4f43-bf3c-396dd90e21d1' DESC LIMIT 1), 'Liên Quân Mobile eSports-Garena',
     '@lienquanmobilesportsgarena', 'vi-VN', true, true, 1, now(), now());
