-- Disrupt was in the game until the season of 2022-01-24, when Enfeeble took its place; broadcasts of 2021 show it. The
-- wiki kept it as an archive entry without a patch, so a game of 2021 could not hold it (ADR-065, V135, V136).
--
-- It gets one snapshot from the first patch the wiki knows, as the other spells of that time have, and the change that
-- removed it. The names and the text are those of its last snapshot; older snapshots stay as they are. A database
-- without the spell or without one of the two patches is left unchanged.
DO $$
DECLARE
    tower_spell UUID;
    first_patch patch.patch_variant%ROWTYPE;
    removed_patch patch.patch_variant%ROWTYPE;
    latest spell.spell_revision%ROWTYPE;
    baseline UUID := gen_random_uuid();
    author_issuer CONSTANT TEXT := 'migration';
    author_subject CONSTANT TEXT := 'V138';
BEGIN
    SELECT owner.id INTO tower_spell FROM spell.spell owner
    WHERE owner.code = 'cam-tru'
      AND NOT EXISTS (SELECT 1 FROM spell.spell_patch_change_set change WHERE change.owner_id = owner.id)
      AND NOT EXISTS (
        SELECT 1 FROM spell.spell_revision dated
        WHERE dated.owner_id = owner.id AND dated.state = 'PUBLISHED'
          AND dated.effective_from_patch_variant_id IS NOT NULL);
    SELECT * INTO first_patch FROM patch.patch_variant
    WHERE variant_code = '2021-01-19' AND status = 'PUBLISHED'
    ORDER BY id LIMIT 1;
    SELECT * INTO removed_patch FROM patch.patch_variant
    WHERE variant_code = '2022-01-24' AND status = 'PUBLISHED' AND ruleset_id = first_patch.ruleset_id;
    IF tower_spell IS NULL OR first_patch.id IS NULL OR removed_patch.id IS NULL THEN
        RETURN;
    END IF;

    SELECT * INTO latest FROM spell.spell_revision
    WHERE owner_id = tower_spell AND ruleset_id = first_patch.ruleset_id AND state = 'PUBLISHED'
    ORDER BY publication_sequence DESC LIMIT 1;
    IF latest.id IS NULL THEN
        RETURN;
    END IF;

    -- An entry holds one draft at most, and the snapshot below starts as a draft.
    UPDATE spell.spell_revision
    SET state = 'DISCARDED', version = version + 1, updated_at = now(),
        updated_by_issuer = author_issuer, updated_by_subject = author_subject
    WHERE owner_id = tower_spell AND ruleset_id = first_patch.ruleset_id AND state = 'DRAFT';

    INSERT INTO spell.spell_revision (id, owner_id, ruleset_id, revision_no, state, version, cause,
        effective_from_patch_variant_id, icon_asset_id, gameplay, created_at, updated_at,
        created_by_issuer, created_by_subject, updated_by_issuer, updated_by_subject)
    SELECT baseline, tower_spell, first_patch.ruleset_id, max(known.revision_no) + 1, 'DRAFT', 1, 'DATA_BASELINE',
        first_patch.id, latest.icon_asset_id,
        latest.gameplay || '{"legacy": false, "availability": "AVAILABLE"}'::jsonb, now(), now(),
        author_issuer, author_subject, author_issuer, author_subject
    FROM spell.spell_revision known
    WHERE known.owner_id = tower_spell AND known.ruleset_id = first_patch.ruleset_id;

    INSERT INTO spell.spell_translation (id, revision_id, locale, target_key, name, summary, description, stat_labels,
        effects, variant_labels)
    SELECT gen_random_uuid(), baseline, copy.locale, copy.target_key, copy.name, copy.summary, copy.description,
        copy.stat_labels, copy.effects, copy.variant_labels
    FROM spell.spell_translation copy WHERE copy.revision_id = latest.id;

    UPDATE spell.spell_revision
    SET state = 'PUBLISHED', version = 2, published_at = now(), publication_sequence = latest.publication_sequence + 1
    WHERE id = baseline;

    INSERT INTO spell.spell_patch_change_set (id, owner_id, ruleset_id, patch_variant_id, from_revision_id,
        to_revision_id, kinds, translations, source_url, recorded_at, recorded_by_issuer, recorded_by_subject)
    VALUES (gen_random_uuid(), tower_spell, first_patch.ruleset_id, removed_patch.id, baseline, baseline,
        '["REMOVED"]',
        '[{"locale": "vi-VN", "text": "Bị loại khỏi game, thay bằng Suy nhược."},
          {"locale": "en-US", "text": "Removed from the game and replaced by Enfeeble."},
          {"locale": "zh-TW", "text": "已自遊戲中移除，由弱化取代。"},
          {"locale": "th-TH", "text": "ถูกนำออกจากเกมและแทนที่ด้วย Enfeeble"},
          {"locale": "id-ID", "text": "Dihapus dari game dan digantikan oleh Enfeeble."}]',
        'https://www.rov.in.th/patch-notes/beta-35', now(), author_issuer, author_subject);

    UPDATE platform.catalog_cache_epoch SET epoch = epoch + 1 WHERE id = 1;
END $$;
