-- The developer's reason for a hero's changes, as the official patch notes give it, one per
-- locale. It is editorial text beside the immutable change set, like the overall assessment: editors set, correct or
-- remove it with an optimistic version, also after recorded changes are locked. Many heroes have no reason, so the row
-- is optional.
CREATE TABLE hero.hero_patch_change_reason (
    change_set_id UUID NOT NULL REFERENCES hero.hero_patch_change_set(id),
    locale VARCHAR(16) NOT NULL,
    reason TEXT NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 4000),
    version BIGINT NOT NULL CHECK (version > 0),
    updated_at TIMESTAMPTZ NOT NULL,
    updated_by_issuer TEXT NOT NULL,
    updated_by_subject TEXT NOT NULL,
    PRIMARY KEY (change_set_id, locale)
);
