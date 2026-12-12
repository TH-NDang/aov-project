-- A gallery image can be one state of a hero's look, or of one skin (ADR-056): a hero with a male and a female body,
-- or a skin that changes form. Lists show the states of a look in turn; the caption names each state.
ALTER TABLE hero.hero_gallery_item DROP CONSTRAINT hero_gallery_item_kind_check;
ALTER TABLE hero.hero_gallery_item ADD CONSTRAINT hero_gallery_item_kind_check
    CHECK (kind IN ('HERO_ART', 'SKIN', 'SKILL', 'STICKER', 'STATE', 'OTHER'));
