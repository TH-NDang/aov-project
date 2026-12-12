-- Every stored picture gets copies at the fixed widths the Wiki draws it at, made by wiki-service and kept beside it
-- in the bucket, so no page needs Cloudflare's image transformations any more (ADR-055). A background worker makes them
-- for new versions and, little by little, for every version stored before this change.
ALTER TABLE media.media_asset_version
    -- The widths made, in ascending order and comma separated, e.g. 128,256,384,768,1536; NULL before any.
    ADD COLUMN copy_widths    VARCHAR(64),
    -- Bytes of those copies together, for the storage figures in Admin.
    ADD COLUMN copy_bytes     BIGINT  NOT NULL DEFAULT 0,
    -- Last time the worker tried and failed; it waits before trying again and gives up after a few failures.
    ADD COLUMN copy_tried_at  TIMESTAMPTZ,
    ADD COLUMN copy_failures  INTEGER NOT NULL DEFAULT 0;
