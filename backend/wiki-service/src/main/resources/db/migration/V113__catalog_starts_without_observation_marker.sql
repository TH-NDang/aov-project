-- Owner decision 12/12/2026: s3-2026-observed was never a patch. It only marked the data read before S4 2026, ordered
-- after 2026-08-26, and it held the first observation of the items, emblems, arcana and spells and the kit of 26
-- heroes before 2026-09-29. Patches before it had no emblem or arcana and only undated items, so a game of 2023 found
-- them only by borrowing from later patches.
--
-- Each item, emblem, arcana and spell observed there now applies from the patch it came into the game: the patch the
-- notes name below, else the first patch the wiki holds (2021-01-19), since no note from then on brings it in. An item
-- or spell with a named patch also has its undated rows moved there, so it is no longer offered before that patch.
-- What it does stays as observed in 2026 until a later revision changes it. A hero observation moves to the last patch
-- before the marker (2026-08-26), when that kit was in force; skill text read backwards from it is unchanged, because
-- that patch's change sets already came before the observation. The marker and its patch are then deleted.
--
-- Published rows are rewritten here only, with their guards off for this update, as V019 did. A database without the
-- marker is left unchanged.
CREATE TEMPORARY TABLE catalog_start (kind TEXT NOT NULL, code TEXT NOT NULL, patch_code TEXT NOT NULL) ON COMMIT DROP;

INSERT INTO catalog_start (kind, code, patch_code) VALUES
    -- Astrolobe, named new in the notes.
    ('item', 'cau-chiem-tinh', '2022-12-02'),
    -- Eclipsing Bow and The Diminisher.
    ('item', 'xa-nhat-cung', '2023-07-19'),
    ('item', 'thuong-khung-kiem', '2023-07-19'),
    -- The support actives Surge, Spout and Probe, on both support lines.
    ('item', 'dai-dia-than-toc', '2024-04-24'),
    ('item', 'liet-hoa-than-toc', '2024-04-24'),
    ('item', 'dai-dia-hoi-huyet', '2024-04-24'),
    ('item', 'liet-hoa-hoi-huyet', '2024-04-24'),
    ('item', 'dai-dia-ma-nhan', '2024-04-24'),
    ('item', 'liet-hoa-ma-nhan', '2024-04-24'),
    -- The four items the notes of that patch name new.
    ('item', 'ma-phap-truong-bao', '2025-06-19'),
    ('item', 'the-uoc-carano', '2025-06-19'),
    ('item', 'huyet-anh-dao', '2025-06-19'),
    ('item', 'chuy-bang-suong', '2025-06-19'),
    -- Alchemy replaced Visceral Boost.
    ('enchantment', 'luyen-kim', '2021-07-06'),
    -- Weaken replaced Disrupt.
    ('spell', 'suy-nhuoc', '2022-01-24');

ALTER TABLE item.item_revision DISABLE TRIGGER item_revision_immutable;
ALTER TABLE enchantment.enchantment_revision DISABLE TRIGGER enchantment_revision_immutable;
ALTER TABLE arcana.arcana_revision DISABLE TRIGGER arcana_revision_immutable;
ALTER TABLE spell.spell_revision DISABLE TRIGGER spell_revision_immutable;
ALTER TABLE hero.hero_revision DISABLE TRIGGER trg_hero_revision_immutable;

DO $$
DECLARE
    marker UUID;
    marker_patch UUID;
    marker_ruleset UUID;
    marker_ordinal BIGINT;
    first_patch UUID;
    previous_patch UUID;
    missing TEXT;
BEGIN
    SELECT id, patch_id, ruleset_id, ruleset_ordinal INTO marker, marker_patch, marker_ruleset, marker_ordinal
    FROM patch.patch_variant
    WHERE variant_code = 's3-2026-observed';
    IF marker IS NULL THEN
        RETURN;
    END IF;

    SELECT string_agg(DISTINCT s.patch_code, ', ') INTO missing
    FROM catalog_start s
    WHERE NOT EXISTS (SELECT 1 FROM patch.patch_variant v
                      WHERE v.variant_code = s.patch_code AND v.ruleset_id = marker_ruleset);
    IF missing IS NOT NULL THEN
        RAISE EXCEPTION 'The patches % are missing, so the catalog cannot leave s3-2026-observed', missing;
    END IF;

    SELECT id INTO first_patch FROM patch.patch_variant
    WHERE ruleset_id = marker_ruleset AND id <> marker
    ORDER BY ruleset_ordinal
    LIMIT 1;
    SELECT id INTO previous_patch FROM patch.patch_variant
    WHERE ruleset_id = marker_ruleset AND ruleset_ordinal < marker_ordinal
    ORDER BY ruleset_ordinal DESC
    LIMIT 1;
    IF previous_patch IS NULL THEN
        RAISE EXCEPTION 's3-2026-observed has no earlier patch to hand its hero observations to';
    END IF;

    -- Items, emblems, arcana and spells: the named patch, else the first patch.
    UPDATE item.item_revision r
    SET effective_from_patch_variant_id = coalesce((
            SELECT v.id FROM catalog_start s
            JOIN item.item i ON i.code = s.code
            JOIN patch.patch_variant v ON v.variant_code = s.patch_code AND v.ruleset_id = marker_ruleset
            WHERE s.kind = 'item' AND i.id = r.owner_id), first_patch)
    WHERE r.effective_from_patch_variant_id = marker;
    UPDATE item.item_revision r
    SET effective_from_patch_variant_id = v.id
    FROM catalog_start s
    JOIN item.item i ON i.code = s.code
    JOIN patch.patch_variant v ON v.variant_code = s.patch_code AND v.ruleset_id = marker_ruleset
    WHERE s.kind = 'item' AND r.owner_id = i.id AND r.ruleset_id = marker_ruleset
      AND r.effective_from_patch_variant_id IS NULL;

    UPDATE enchantment.enchantment_revision r
    SET effective_from_patch_variant_id = coalesce((
            SELECT v.id FROM catalog_start s
            JOIN enchantment.enchantment e ON e.code = s.code
            JOIN patch.patch_variant v ON v.variant_code = s.patch_code AND v.ruleset_id = marker_ruleset
            WHERE s.kind = 'enchantment' AND e.id = r.owner_id), first_patch)
    WHERE r.effective_from_patch_variant_id = marker;

    UPDATE arcana.arcana_revision
    SET effective_from_patch_variant_id = first_patch
    WHERE effective_from_patch_variant_id = marker;

    UPDATE spell.spell_revision r
    SET effective_from_patch_variant_id = coalesce((
            SELECT v.id FROM catalog_start s
            JOIN spell.spell e ON e.code = s.code
            JOIN patch.patch_variant v ON v.variant_code = s.patch_code AND v.ruleset_id = marker_ruleset
            WHERE s.kind = 'spell' AND e.id = r.owner_id), first_patch)
    WHERE r.effective_from_patch_variant_id = marker;
    UPDATE spell.spell_revision r
    SET effective_from_patch_variant_id = v.id
    FROM catalog_start s
    JOIN spell.spell e ON e.code = s.code
    JOIN patch.patch_variant v ON v.variant_code = s.patch_code AND v.ruleset_id = marker_ruleset
    WHERE s.kind = 'spell' AND r.owner_id = e.id AND r.ruleset_id = marker_ruleset
      AND r.effective_from_patch_variant_id IS NULL;

    -- Heroes: the patch in force when the kit was read.
    UPDATE hero.hero_revision
    SET effective_from_patch_variant_id = previous_patch
    WHERE effective_from_patch_variant_id = marker;

    -- Rows that name a patch without a foreign key must not keep pointing at the deleted one.
    IF EXISTS (SELECT 1 FROM hero.hero_patch_change_set WHERE patch_variant_id = marker)
       OR EXISTS (SELECT 1 FROM hero.hero_history_entry WHERE patch_variant_id = marker)
       OR EXISTS (SELECT 1 FROM hero.hero_gallery_item WHERE until_patch_variant_id = marker)
       OR EXISTS (SELECT 1 FROM video.subject_video WHERE patch_variant_id = marker) THEN
        RAISE EXCEPTION 's3-2026-observed is still named by hero history or videos';
    END IF;

    DELETE FROM patch.patch_variant WHERE id = marker;
    IF NOT EXISTS (SELECT 1 FROM patch.patch_variant WHERE patch_id = marker_patch) THEN
        DELETE FROM patch.game_patch_translation WHERE patch_id = marker_patch;
        DELETE FROM patch.game_patch WHERE id = marker_patch;
    END IF;

    UPDATE platform.catalog_cache_epoch SET epoch = epoch + 1 WHERE id = 1;
END $$;

ALTER TABLE item.item_revision ENABLE TRIGGER item_revision_immutable;
ALTER TABLE enchantment.enchantment_revision ENABLE TRIGGER enchantment_revision_immutable;
ALTER TABLE arcana.arcana_revision ENABLE TRIGGER arcana_revision_immutable;
ALTER TABLE spell.spell_revision ENABLE TRIGGER spell_revision_immutable;
ALTER TABLE hero.hero_revision ENABLE TRIGGER trg_hero_revision_immutable;
