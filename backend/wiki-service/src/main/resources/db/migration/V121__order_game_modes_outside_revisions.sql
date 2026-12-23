-- ADR-023: where a mode stands in its group is no part of what a revision says. It is changed by dragging, for a whole
-- group at once, and readers see it without a new revision of every mode that moved.
ALTER TABLE gamemode.game_mode
    ADD COLUMN display_order INTEGER CHECK (display_order > 0);

UPDATE gamemode.game_mode mode
SET display_order = placed.place
FROM (
    SELECT mode_id, row_number() OVER (PARTITION BY content ->> 'group' ORDER BY (content ->> 'order')::INTEGER NULLS LAST,
        content ->> 'name') AS place
    FROM (
        SELECT DISTINCT ON (mode_id) mode_id, content
        FROM gamemode.game_mode_revision
        WHERE state <> 'DISCARDED'
        -- What readers see says where the mode stands; a draft only does where nothing is published.
        ORDER BY mode_id, (state = 'PUBLISHED') DESC, revision_no DESC
    ) shown
) placed
WHERE placed.mode_id = mode.id;

UPDATE gamemode.game_mode_revision SET content = content - 'order' WHERE content ? 'order';
