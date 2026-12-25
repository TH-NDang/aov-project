-- A skin that never came out in a market of a language has no name of the game's own there. The Wiki then translates it,
-- and keeps the name it translated, so readers are told the name may be wrong. Null for a name the game gives itself.
ALTER TABLE hero.hero_skin_translation ADD COLUMN translated_from VARCHAR(120)
    CHECK (translated_from <> '');
