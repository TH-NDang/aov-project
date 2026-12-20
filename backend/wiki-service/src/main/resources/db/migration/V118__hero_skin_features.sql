-- The lines a skin's detail panel lists in the game, each with the glyph the game puts in front of it (ADR-064). Like
-- a release date, the list follows the game rather than a patch, so it sits beside the versioned skin content and
-- changes without a draft. It is kept per market because each market's client words the lines its own way.
CREATE TABLE hero.hero_skin_feature_list (
    id UUID PRIMARY KEY,
    hero_id UUID NOT NULL,
    skin_key VARCHAR(64) NOT NULL,
    region_code VARCHAR(16) NOT NULL CHECK (region_code ~ '^[A-Z]{2,16}$'),
    lock_version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    updated_by_issuer TEXT NOT NULL,
    updated_by_subject TEXT NOT NULL,
    -- One list per skin and market; the Wiki reads a hero's lists of one market at once through this index.
    CONSTRAINT uq_hero_skin_feature_list UNIQUE (hero_id, region_code, skin_key),
    FOREIGN KEY (hero_id, skin_key) REFERENCES hero.hero_skin (hero_id, skin_key)
);

-- The lines in the order the game shows them. A line without a kind is a heading the game writes without a glyph,
-- such as the title of a champion skin.
CREATE TABLE hero.hero_skin_feature_line (
    list_id UUID NOT NULL REFERENCES hero.hero_skin_feature_list (id) ON DELETE CASCADE,
    position INTEGER NOT NULL CHECK (position >= 0),
    kind VARCHAR(16) CHECK (kind IN ('SKILL', 'SOUND', 'VOICE', 'SCENE', 'RECALL', 'FRAME', 'SPARKLE', 'DANCER',
        'MASKS', 'LOOK', 'STAR', 'SHADES', 'BURST', 'POSE', 'WINGS', 'MONSTER')),
    text VARCHAR(200) NOT NULL CHECK (btrim(text) <> ''),
    PRIMARY KEY (list_id, position)
);
