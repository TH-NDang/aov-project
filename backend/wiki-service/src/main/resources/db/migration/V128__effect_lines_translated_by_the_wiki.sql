-- A skin a market never sold has no lines in that market's words. The Wiki then translates the lines another market's
-- game shows, and keeps the words it translated, so readers are told a line may be wrong (ADR-064). Null for a line in
-- the game's own words.
ALTER TABLE hero.hero_skin_feature_line ADD COLUMN translated_from VARCHAR(200)
    CHECK (btrim(translated_from) <> '');
