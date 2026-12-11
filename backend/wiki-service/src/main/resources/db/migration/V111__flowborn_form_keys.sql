-- ADR-024 addendum (owner 11/12/2026): Flowborn's form keys name the class the form plays, as the game does, instead of
-- the lane shorthand: marksman for the form keyed ad, mage for the form keyed mid. A form's code is its hero's code
-- followed by its key (V060), so the codes become flowborn-marksman and flowborn-mage. Each old code stays a legacy
-- code of its form (V019), so old links, imported games and every lookup by code still find it. Identities, revisions,
-- skins, images and every reference by id are unchanged. A database without these forms is left unchanged.
DO $$
DECLARE
    renamed RECORD;
    changed BOOLEAN := FALSE;
BEGIN
    FOR renamed IN
        SELECT f.hero_id, h.code AS old_code, p.code || '-' || v.new_key AS new_code, v.new_key
        FROM (VALUES ('ad', 'marksman'), ('mid', 'mage')) AS v (old_key, new_key)
        JOIN hero.hero p ON p.code = 'flowborn'
        JOIN hero.hero_form f ON f.parent_hero_id = p.id AND f.form_key = v.old_key
        JOIN hero.hero h ON h.id = f.hero_id
    LOOP
        IF EXISTS (SELECT 1 FROM hero.hero WHERE code = renamed.new_code)
                OR EXISTS (SELECT 1 FROM hero.hero_code_alias WHERE legacy_code = renamed.new_code) THEN
            RAISE EXCEPTION 'Hero code % is already taken', renamed.new_code;
        END IF;

        INSERT INTO hero.hero_code_alias (legacy_code, hero_id) VALUES (renamed.old_code, renamed.hero_id)
        ON CONFLICT (legacy_code) DO NOTHING;
        -- The code first: the form guard checks the new key against the form's code.
        UPDATE hero.hero SET code = renamed.new_code WHERE id = renamed.hero_id;
        UPDATE hero.hero_form SET form_key = renamed.new_key WHERE hero_id = renamed.hero_id;
        changed := TRUE;
    END LOOP;

    IF changed THEN
        UPDATE platform.catalog_cache_epoch SET epoch = epoch + 1 WHERE id = 1;
    END IF;
END $$;
