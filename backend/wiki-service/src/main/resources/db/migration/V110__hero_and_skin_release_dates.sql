-- The day a hero, or one of its skins, came out in a market (ADR-053). Like the shop, this follows the game's calendar
-- rather than a patch, so it sits beside the versioned hero content and changes without a draft. A row without a skin
-- key is the hero's own release. When only the month or the year is known, the date is the first day of it and the
-- precision says so.
CREATE TABLE hero.hero_release (
    id UUID PRIMARY KEY,
    hero_id UUID NOT NULL REFERENCES hero.hero (id),
    skin_key VARCHAR(64),
    region_code VARCHAR(16) NOT NULL CHECK (region_code ~ '^[A-Z]{2,16}$'),
    released_on DATE NOT NULL,
    date_precision VARCHAR(8) NOT NULL CHECK (date_precision IN ('DAY', 'MONTH', 'YEAR')),
    note VARCHAR(500),
    -- Set once an editor has checked the date against its sources; an import or a correction made without that check
    -- leaves it empty, so the release waits in Admin's review list.
    reviewed_at TIMESTAMPTZ,
    reviewed_by_issuer TEXT,
    reviewed_by_subject TEXT,
    lock_version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    updated_by_issuer TEXT NOT NULL,
    updated_by_subject TEXT NOT NULL,
    -- One release of the hero and one of each skin per market.
    CONSTRAINT uq_hero_release UNIQUE NULLS NOT DISTINCT (hero_id, skin_key, region_code),
    FOREIGN KEY (hero_id, skin_key) REFERENCES hero.hero_skin (hero_id, skin_key),
    CHECK (date_precision <> 'MONTH' OR extract(DAY FROM released_on) = 1),
    CHECK (date_precision <> 'YEAR' OR (extract(DAY FROM released_on) = 1 AND extract(MONTH FROM released_on) = 1)),
    CHECK ((reviewed_at IS NULL) = (reviewed_by_subject IS NULL) AND (reviewed_at IS NULL) = (reviewed_by_issuer IS NULL))
);

-- Where a release was read, in the order an editor lists them: the source the date rests on first, then those that
-- only confirm or contradict it (another market, a fan wiki), so a reviewer can open each one again.
CREATE TABLE hero.hero_release_source (
    release_id UUID NOT NULL REFERENCES hero.hero_release (id) ON DELETE CASCADE,
    position INTEGER NOT NULL CHECK (position >= 0),
    kind VARCHAR(16) NOT NULL CHECK (kind IN ('PATCH_NOTE', 'OFFICIAL_POST', 'OFFICIAL_VIDEO', 'CROSS_CHECK', 'OTHER')),
    url TEXT NOT NULL CHECK (url ~ '^https?://' AND length(url) <= 2048),
    note VARCHAR(200),
    PRIMARY KEY (release_id, position)
);

-- The skin library reads a market's releases at once.
CREATE INDEX ix_hero_release_region ON hero.hero_release (region_code, hero_id);
