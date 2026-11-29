-- Per-locale public slugs (owner decision 2026-11-28): each Wiki entry has one current slug per Wiki locale, such as
-- /vi/tuong/ngo-khong and /en/hero/wukong, and every slug it ever had keeps resolving to it. The code stays the
-- internal identifier. Each catalog module keeps the slugs of its own entries in its own schema.
--
-- A slug of one kind in one locale belongs to one owner forever: the unique key covers retired rows too, so an old
-- link never lands on another entry. Rows are never deleted; the only change is retiring a slug (retired_at set) or
-- reviving one of the owner's retired slugs (retired_at cleared). Hero forms (ADR-024) have no slug of their own.
-- Terms are keyed by reference_key without a foreign key, because their entries are recreated on every settings save.
--
-- Nothing is backfilled here: folding Vietnamese names needs Java (the database has no unaccent), so the service
-- fills the missing slugs at startup and after each publication.

CREATE TABLE hero.hero_slug (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES hero.hero (id),
    locale VARCHAR(16) NOT NULL CHECK (locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$'),
    slug VARCHAR(120) NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    retired_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    created_by_issuer TEXT NOT NULL,
    created_by_subject TEXT NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    UNIQUE (locale, slug)
);
CREATE UNIQUE INDEX uq_hero_slug_current ON hero.hero_slug (owner_id, locale) WHERE retired_at IS NULL;
CREATE INDEX ix_hero_slug_owner ON hero.hero_slug (owner_id);

CREATE FUNCTION hero.guard_hero_slug() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION '%.% rows are never deleted', TG_TABLE_SCHEMA, TG_TABLE_NAME;
    END IF;
    IF (to_jsonb(NEW) - 'retired_at' - 'version') IS DISTINCT FROM (to_jsonb(OLD) - 'retired_at' - 'version') THEN
        RAISE EXCEPTION '%.% rows change only by being retired or revived', TG_TABLE_SCHEMA, TG_TABLE_NAME;
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER trg_hero_slug_guard BEFORE UPDATE OR DELETE ON hero.hero_slug
    FOR EACH ROW EXECUTE FUNCTION hero.guard_hero_slug();

CREATE TABLE item.item_slug (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES item.item (id),
    locale VARCHAR(16) NOT NULL CHECK (locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$'),
    slug VARCHAR(120) NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    retired_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    created_by_issuer TEXT NOT NULL,
    created_by_subject TEXT NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    UNIQUE (locale, slug)
);
CREATE UNIQUE INDEX uq_item_slug_current ON item.item_slug (owner_id, locale) WHERE retired_at IS NULL;
CREATE INDEX ix_item_slug_owner ON item.item_slug (owner_id);

CREATE FUNCTION item.guard_item_slug() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION '%.% rows are never deleted', TG_TABLE_SCHEMA, TG_TABLE_NAME;
    END IF;
    IF (to_jsonb(NEW) - 'retired_at' - 'version') IS DISTINCT FROM (to_jsonb(OLD) - 'retired_at' - 'version') THEN
        RAISE EXCEPTION '%.% rows change only by being retired or revived', TG_TABLE_SCHEMA, TG_TABLE_NAME;
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER trg_item_slug_guard BEFORE UPDATE OR DELETE ON item.item_slug
    FOR EACH ROW EXECUTE FUNCTION item.guard_item_slug();

CREATE TABLE arcana.arcana_slug (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES arcana.arcana (id),
    locale VARCHAR(16) NOT NULL CHECK (locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$'),
    slug VARCHAR(120) NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    retired_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    created_by_issuer TEXT NOT NULL,
    created_by_subject TEXT NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    UNIQUE (locale, slug)
);
CREATE UNIQUE INDEX uq_arcana_slug_current ON arcana.arcana_slug (owner_id, locale) WHERE retired_at IS NULL;
CREATE INDEX ix_arcana_slug_owner ON arcana.arcana_slug (owner_id);

CREATE FUNCTION arcana.guard_arcana_slug() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION '%.% rows are never deleted', TG_TABLE_SCHEMA, TG_TABLE_NAME;
    END IF;
    IF (to_jsonb(NEW) - 'retired_at' - 'version') IS DISTINCT FROM (to_jsonb(OLD) - 'retired_at' - 'version') THEN
        RAISE EXCEPTION '%.% rows change only by being retired or revived', TG_TABLE_SCHEMA, TG_TABLE_NAME;
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER trg_arcana_slug_guard BEFORE UPDATE OR DELETE ON arcana.arcana_slug
    FOR EACH ROW EXECUTE FUNCTION arcana.guard_arcana_slug();

CREATE TABLE spell.spell_slug (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES spell.spell (id),
    locale VARCHAR(16) NOT NULL CHECK (locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$'),
    slug VARCHAR(120) NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    retired_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    created_by_issuer TEXT NOT NULL,
    created_by_subject TEXT NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    UNIQUE (locale, slug)
);
CREATE UNIQUE INDEX uq_spell_slug_current ON spell.spell_slug (owner_id, locale) WHERE retired_at IS NULL;
CREATE INDEX ix_spell_slug_owner ON spell.spell_slug (owner_id);

CREATE FUNCTION spell.guard_spell_slug() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION '%.% rows are never deleted', TG_TABLE_SCHEMA, TG_TABLE_NAME;
    END IF;
    IF (to_jsonb(NEW) - 'retired_at' - 'version') IS DISTINCT FROM (to_jsonb(OLD) - 'retired_at' - 'version') THEN
        RAISE EXCEPTION '%.% rows change only by being retired or revived', TG_TABLE_SCHEMA, TG_TABLE_NAME;
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER trg_spell_slug_guard BEFORE UPDATE OR DELETE ON spell.spell_slug
    FOR EACH ROW EXECUTE FUNCTION spell.guard_spell_slug();

CREATE TABLE enchantment.enchantment_slug (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES enchantment.enchantment (id),
    locale VARCHAR(16) NOT NULL CHECK (locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$'),
    slug VARCHAR(120) NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    retired_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    created_by_issuer TEXT NOT NULL,
    created_by_subject TEXT NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    UNIQUE (locale, slug)
);
CREATE UNIQUE INDEX uq_enchantment_slug_current ON enchantment.enchantment_slug (owner_id, locale)
    WHERE retired_at IS NULL;
CREATE INDEX ix_enchantment_slug_owner ON enchantment.enchantment_slug (owner_id);

CREATE FUNCTION enchantment.guard_enchantment_slug() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION '%.% rows are never deleted', TG_TABLE_SCHEMA, TG_TABLE_NAME;
    END IF;
    IF (to_jsonb(NEW) - 'retired_at' - 'version') IS DISTINCT FROM (to_jsonb(OLD) - 'retired_at' - 'version') THEN
        RAISE EXCEPTION '%.% rows change only by being retired or revived', TG_TABLE_SCHEMA, TG_TABLE_NAME;
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER trg_enchantment_slug_guard BEFORE UPDATE OR DELETE ON enchantment.enchantment_slug
    FOR EACH ROW EXECUTE FUNCTION enchantment.guard_enchantment_slug();

CREATE TABLE gamemode.game_mode_slug (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES gamemode.game_mode (id),
    locale VARCHAR(16) NOT NULL CHECK (locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$'),
    slug VARCHAR(120) NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    retired_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    created_by_issuer TEXT NOT NULL,
    created_by_subject TEXT NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    UNIQUE (locale, slug)
);
CREATE UNIQUE INDEX uq_game_mode_slug_current ON gamemode.game_mode_slug (owner_id, locale) WHERE retired_at IS NULL;
CREATE INDEX ix_game_mode_slug_owner ON gamemode.game_mode_slug (owner_id);

CREATE FUNCTION gamemode.guard_game_mode_slug() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION '%.% rows are never deleted', TG_TABLE_SCHEMA, TG_TABLE_NAME;
    END IF;
    IF (to_jsonb(NEW) - 'retired_at' - 'version') IS DISTINCT FROM (to_jsonb(OLD) - 'retired_at' - 'version') THEN
        RAISE EXCEPTION '%.% rows change only by being retired or revived', TG_TABLE_SCHEMA, TG_TABLE_NAME;
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER trg_game_mode_slug_guard BEFORE UPDATE OR DELETE ON gamemode.game_mode_slug
    FOR EACH ROW EXECUTE FUNCTION gamemode.guard_game_mode_slug();

CREATE TABLE terminology.term_slug (
    id UUID PRIMARY KEY,
    reference_key VARCHAR(128) NOT NULL,
    locale VARCHAR(16) NOT NULL CHECK (locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$'),
    slug VARCHAR(120) NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    retired_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    created_by_issuer TEXT NOT NULL,
    created_by_subject TEXT NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    UNIQUE (locale, slug)
);
CREATE UNIQUE INDEX uq_term_slug_current ON terminology.term_slug (reference_key, locale) WHERE retired_at IS NULL;
CREATE INDEX ix_term_slug_owner ON terminology.term_slug (reference_key);

CREATE FUNCTION terminology.guard_term_slug() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION '%.% rows are never deleted', TG_TABLE_SCHEMA, TG_TABLE_NAME;
    END IF;
    IF (to_jsonb(NEW) - 'retired_at' - 'version') IS DISTINCT FROM (to_jsonb(OLD) - 'retired_at' - 'version') THEN
        RAISE EXCEPTION '%.% rows change only by being retired or revived', TG_TABLE_SCHEMA, TG_TABLE_NAME;
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER trg_term_slug_guard BEFORE UPDATE OR DELETE ON terminology.term_slug
    FOR EACH ROW EXECUTE FUNCTION terminology.guard_term_slug();

-- Cached catalog payloads written before slugs existed are dropped.
UPDATE platform.catalog_cache_epoch SET epoch = epoch + 1 WHERE id = 1;
