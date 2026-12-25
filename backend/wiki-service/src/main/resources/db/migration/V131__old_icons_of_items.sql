-- The icons an item had before the one in play, kept beside the item as a hero keeps its old looks (ADR-085). They are
-- editorial: editors add or remove one at once, without publishing the item again. Nothing dates them, so they stand in
-- the order they were added.
CREATE TABLE item.item_old_icon (
    id UUID PRIMARY KEY,
    item_id UUID NOT NULL REFERENCES item.item (id),
    asset_id UUID NOT NULL,
    added_at TIMESTAMPTZ NOT NULL,
    added_by_issuer TEXT NOT NULL,
    added_by_subject TEXT NOT NULL,
    UNIQUE (item_id, asset_id)
);

CREATE INDEX ix_item_old_icon_asset ON item.item_old_icon (asset_id);
