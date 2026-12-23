-- Tier A and ranked reward skins list a line or a few, yet change next to nothing in a match. Editors mark such a list so
-- the Wiki says "almost no effects" in place of its lines; the lines stay recorded as the game shows them (ADR-064).
ALTER TABLE hero.hero_skin_feature_list ADD COLUMN almost_none BOOLEAN NOT NULL DEFAULT FALSE;
