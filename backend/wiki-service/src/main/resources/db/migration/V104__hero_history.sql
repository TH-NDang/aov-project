-- Memorable moments of a hero that patch notes do not hold: the hero it replaced, a former name, an old look and other
-- notable moments (ADR-044). Releases and reworks are read from the recorded patch changes; an entry here only adds to
-- them, such as a release before the recorded patches.
-- Entries are editorial: editors add, correct or remove them at once, without publishing the hero again.
CREATE TABLE hero.hero_history_entry (
    id UUID PRIMARY KEY,
    hero_id UUID NOT NULL REFERENCES hero.hero (id),
    kind VARCHAR(16) NOT NULL CHECK (kind IN ('RELEASE', 'REPLACED', 'RENAMED', 'NEW_LOOK', 'MOMENT')),
    happened_on DATE NOT NULL,
    date_precision VARCHAR(8) NOT NULL CHECK (date_precision IN ('DAY', 'MONTH', 'YEAR')),
    patch_variant_id UUID,
    former_name VARCHAR(80) CHECK (former_name IS NULL OR length(btrim(former_name)) BETWEEN 1 AND 80),
    source_url TEXT CHECK (source_url IS NULL OR length(source_url) <= 2048),
    sort_order INTEGER NOT NULL,
    lock_version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    created_by_issuer TEXT NOT NULL,
    created_by_subject TEXT NOT NULL,
    CHECK ((kind IN ('REPLACED', 'RENAMED')) = (former_name IS NOT NULL))
);

CREATE INDEX ix_hero_history_entry_hero ON hero.hero_history_entry (hero_id, happened_on);

-- The entry's words, one row per locale.
CREATE TABLE hero.hero_history_text (
    entry_id UUID NOT NULL REFERENCES hero.hero_history_entry (id) ON DELETE CASCADE,
    locale VARCHAR(16) NOT NULL,
    title VARCHAR(120) NOT NULL CHECK (length(btrim(title)) >= 1),
    body TEXT NOT NULL DEFAULT '' CHECK (length(body) <= 2000),
    PRIMARY KEY (entry_id, locale)
);

-- Pictures of the moment, such as the old default art or the replaced hero's skill icons, kept in media.
CREATE TABLE hero.hero_history_image (
    entry_id UUID NOT NULL REFERENCES hero.hero_history_entry (id) ON DELETE CASCADE,
    position INTEGER NOT NULL CHECK (position >= 0),
    asset_id UUID NOT NULL,
    label VARCHAR(80),
    PRIMARY KEY (entry_id, position),
    UNIQUE (entry_id, asset_id)
);

CREATE INDEX ix_hero_history_image_asset ON hero.hero_history_image (asset_id);
