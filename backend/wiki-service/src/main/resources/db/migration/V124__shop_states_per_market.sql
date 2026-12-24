-- Prices and skins differ per market (ADR-072). A market can now say it never got a hero or a skin, which is not the same
-- as a shop that stopped selling it, and a step can name the page it was read from.
ALTER TABLE hero.hero_shop_price DROP CONSTRAINT hero_shop_price_availability_check;
ALTER TABLE hero.hero_shop_price ADD CONSTRAINT hero_shop_price_availability_check
    CHECK (availability IN ('ON_SALE','NOT_OPEN','COMING_SOON','NOT_RELEASED','UNKNOWN'));
ALTER TABLE hero.hero_shop_price ADD CONSTRAINT ck_hero_shop_price_not_released
    CHECK (availability <> 'NOT_RELEASED' OR (gold_price IS NULL AND voucher_price IS NULL));
ALTER TABLE hero.hero_shop_price ADD COLUMN source_url TEXT
    CHECK (source_url ~ '^https?://' AND length(source_url) <= 2048);

ALTER TABLE hero.hero_skin_acquisition DROP CONSTRAINT hero_skin_acquisition_method_check;
ALTER TABLE hero.hero_skin_acquisition ADD CONSTRAINT hero_skin_acquisition_method_check
    CHECK (method IN ('VOUCHER','EVENT','NOT_OPEN','OTHER','NOT_RELEASED','UNKNOWN'));
ALTER TABLE hero.hero_skin_acquisition ADD COLUMN source_url TEXT
    CHECK (source_url ~ '^https?://' AND length(source_url) <= 2048);
