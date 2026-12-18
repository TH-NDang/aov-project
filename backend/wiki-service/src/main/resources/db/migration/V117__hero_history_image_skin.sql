-- A history picture may name the hero's skin it shows (ADR-044, addendum 16/12/2026): an old look is usually the art of
-- a skin the hero still has, so the Wiki calls it by that skin's name in the reader's language. The label stays a short
-- note beside it, such as the years the art was used.
ALTER TABLE hero.hero_history_image ADD COLUMN skin_key VARCHAR(64);
