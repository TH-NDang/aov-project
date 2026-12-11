-- ADR-024 addendum (owner 11/12/2026): a hero holding forms is never a release; each form records its own. Patch
-- 2026-03-27 had two release change sets for Flowborn: the form's own (88ce1425, flowborn-marksman) and a copy on the
-- holder (660fa009) that repeats it. The owner chose to remove the copy. Its rows go through the rewrite that
-- V078 allows, so the append-only guards stay in force everywhere else. A database without it is left unchanged.
DO $$
DECLARE
    copy CONSTANT UUID := '660fa009-9a63-4445-a959-9b2566efed88';
BEGIN
    IF NOT EXISTS (SELECT 1 FROM hero.hero_patch_change_set c JOIN hero.hero_form f ON f.parent_hero_id = c.hero_id
                   WHERE c.id = copy) THEN
        RETURN;
    END IF;
    PERFORM set_config('hero.change_history_rewrite', 'on', true);
    DELETE FROM hero.hero_mechanic_change_previous
    WHERE mechanic_change_id IN (SELECT id FROM hero.hero_mechanic_change WHERE change_set_id = copy);
    DELETE FROM hero.hero_stat_change WHERE change_set_id = copy;
    DELETE FROM hero.hero_skill_change WHERE change_set_id = copy;
    DELETE FROM hero.hero_role_change WHERE change_set_id = copy;
    DELETE FROM hero.hero_visual_change WHERE change_set_id = copy;
    DELETE FROM hero.hero_mechanic_change WHERE change_set_id = copy;
    DELETE FROM hero.hero_other_change WHERE change_set_id = copy;
    DELETE FROM hero.hero_patch_change_translation WHERE change_set_id = copy;
    DELETE FROM hero.hero_patch_change_reason WHERE change_set_id = copy;
    DELETE FROM hero.hero_patch_change_position WHERE change_set_id = copy;
    DELETE FROM hero.hero_patch_assessment WHERE change_set_id = copy;
    DELETE FROM hero.hero_patch_change_set WHERE id = copy;
    PERFORM set_config('hero.change_history_rewrite', 'off', true);
    UPDATE platform.catalog_cache_epoch SET epoch = epoch + 1 WHERE id = 1;
END $$;
