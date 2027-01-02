-- Builds worked out by the machine for a version that has too few real ones yet (ADR-103). A run is one calculation for
-- one version; each of its builds waits until an editor approves it, and only approved ones reach the Wiki. Heroes and
-- items are logical UUIDs checked by their owning modules when written, as in the rest of this schema.
CREATE TABLE build.machine_run (
    id UUID PRIMARY KEY,
    code VARCHAR(120) NOT NULL UNIQUE CHECK (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    patch_variant_id UUID NOT NULL REFERENCES patch.patch_variant (id),
    method VARCHAR(64) NOT NULL CHECK (method ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    made_at TIMESTAMP WITH TIME ZONE NOT NULL,
    note VARCHAR(2000),
    -- What the items its builds name do at that version, told once for all of them.
    items JSONB NOT NULL CHECK (jsonb_typeof(items) = 'array'),
    version BIGINT NOT NULL CHECK (version >= 0),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_by_issuer VARCHAR(255) NOT NULL,
    created_by_subject VARCHAR(255) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX machine_run_recent_idx ON build.machine_run (made_at DESC, id);

-- `items` is the build as it stands, in buying order; `made` is what the machine chose and why, and never changes.
CREATE TABLE build.machine_build (
    id UUID PRIMARY KEY,
    run_id UUID NOT NULL REFERENCES build.machine_run (id) ON DELETE CASCADE,
    hero_id UUID NOT NULL,
    damage_kind VARCHAR(16) NOT NULL CHECK (damage_kind IN ('PHYSICAL', 'MAGICAL')),
    place VARCHAR(16) NOT NULL CHECK (place IN ('LANE', 'JUNGLE', 'SUPPORT')),
    status VARCHAR(16) NOT NULL CHECK (status IN ('WAITING', 'APPROVED', 'REJECTED')),
    items JSONB NOT NULL CHECK (jsonb_typeof(items) = 'array' AND jsonb_array_length(items) = 6),
    made JSONB NOT NULL CHECK (jsonb_typeof(made) = 'object'),
    note VARCHAR(1000),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    reviewed_by_issuer VARCHAR(255),
    reviewed_by_subject VARCHAR(255),
    version BIGINT NOT NULL CHECK (version >= 0),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT machine_build_way UNIQUE (run_id, hero_id, damage_kind, place),
    CONSTRAINT machine_build_reviewed_by CHECK ((reviewed_at IS NULL) = (reviewed_by_issuer IS NULL)
        AND (reviewed_at IS NULL) = (reviewed_by_subject IS NULL)),
    -- Nothing reaches the Wiki without the name of who let it through.
    CONSTRAINT machine_build_decided CHECK (status = 'WAITING' OR reviewed_at IS NOT NULL)
);

CREATE INDEX machine_build_hero_idx ON build.machine_build (hero_id) WHERE status = 'APPROVED';
