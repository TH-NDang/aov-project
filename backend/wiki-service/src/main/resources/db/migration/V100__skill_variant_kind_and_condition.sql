-- A skill that shares its slot with other variants may say how it comes about: a form the hero switches into, an
-- enhanced version the skill turns into for a while, or a further cast of the same skill. NULL leaves it to the reader,
-- who infers it from the variant's form name.
ALTER TABLE hero.hero_skill_snapshot
    ADD COLUMN variant_kind VARCHAR(16),
    ADD CONSTRAINT hero_skill_snapshot_variant_kind_check
        CHECK (variant_kind IS NULL OR variant_kind IN ('FORM', 'ENHANCED', 'RECAST'));

-- One line an editor writes for when a variant applies, which the game itself never shows. NULL means none is written.
-- Published rows keep NULL: a condition reaches a published hero through a new draft.
ALTER TABLE hero.hero_skill_translation
    ADD COLUMN variant_condition VARCHAR(200),
    ADD CONSTRAINT hero_skill_translation_variant_condition_check
        CHECK (variant_condition IS NULL
            OR (btrim(variant_condition) <> '' AND strpos(variant_condition, chr(10)) = 0
                AND strpos(variant_condition, chr(13)) = 0));
