-- The day a hero, or one of its skins, came out in a market (ADR-052). Like the shop, this follows the game's calendar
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
    source_url TEXT CHECK (source_url IS NULL OR length(source_url) <= 2048),
    note VARCHAR(500),
    lock_version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    updated_by_issuer TEXT NOT NULL,
    updated_by_subject TEXT NOT NULL,
    -- One release of the hero and one of each skin per market.
    CONSTRAINT uq_hero_release UNIQUE NULLS NOT DISTINCT (hero_id, skin_key, region_code),
    FOREIGN KEY (hero_id, skin_key) REFERENCES hero.hero_skin (hero_id, skin_key),
    CHECK (date_precision <> 'MONTH' OR extract(DAY FROM released_on) = 1),
    CHECK (date_precision <> 'YEAR' OR (extract(DAY FROM released_on) = 1 AND extract(MONTH FROM released_on) = 1))
);

-- The skin library reads a market's releases at once.
CREATE INDEX ix_hero_release_region ON hero.hero_release (region_code, hero_id);
