-- Clips filmed in the game that show a hero's abilities (ADR-095): one clip per ability, or a combo of the whole kit.
-- The Wiki plays the clips of a hero as one film, in this order. Like the skin panels, they are editorial data beside
-- the hero: saving one takes effect at once, without a draft. The situations of a clip, what to notice in them and
-- where the picture is slowed down are read and written whole, so they stay in one document. The two assets belong to
-- the media module, which asks this one before it deletes either.
CREATE TABLE hero.hero_skill_demo (
    id UUID PRIMARY KEY,
    hero_id UUID NOT NULL REFERENCES hero.hero (id),
    demo_key VARCHAR(64) NOT NULL CHECK (demo_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    -- The ability in the hero's kit; null for a combo. The kit is versioned content, so there is no foreign key.
    skill_key VARCHAR(64),
    position INTEGER NOT NULL CHECK (position >= 0),
    duration_seconds NUMERIC(6, 2) NOT NULL CHECK (duration_seconds > 0),
    video_asset_id UUID NOT NULL,
    still_asset_id UUID NOT NULL,
    cases JSONB NOT NULL CHECK (jsonb_typeof(cases) = 'array' AND jsonb_array_length(cases) > 0),
    lock_version BIGINT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    updated_by_issuer TEXT NOT NULL,
    updated_by_subject TEXT NOT NULL,
    CONSTRAINT uq_hero_skill_demo UNIQUE (hero_id, demo_key)
);
