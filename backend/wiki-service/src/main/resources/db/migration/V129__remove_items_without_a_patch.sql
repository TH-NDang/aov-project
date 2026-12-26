-- An item the game removed before the first patch on record has no patch to name (ADR-083). Its removal is still a
-- recorded change with a source, so the patch may be absent for a removal, once for each item of a ruleset.
ALTER TABLE item.item_patch_change_set ALTER COLUMN patch_variant_id DROP NOT NULL;
ALTER TABLE item.item_patch_change_set ADD CONSTRAINT item_change_patch
    CHECK (patch_variant_id IS NOT NULL OR kinds = '["REMOVED"]'::jsonb);
CREATE UNIQUE INDEX item_undated_removal ON item.item_patch_change_set (owner_id, ruleset_id)
    WHERE patch_variant_id IS NULL;
