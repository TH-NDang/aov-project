-- Every rule tournaments were put in tiers by, for those who ask why a tier is or was what it is (ADR-080). The service
-- adds a line when what it works tiers out with moves; applied_at is empty for the way that came with the import.
CREATE TABLE tournament.tier_rule (
    id uuid PRIMARY KEY,
    method varchar(20) NOT NULL,
    applied_at timestamptz UNIQUE,
    -- Of the points only, and filled by the service: its numbers and what events are held against.
    rules jsonb,
    -- How many published tournaments changed their tier when it came.
    moved integer
);

INSERT INTO tournament.tier_rule (id, method, applied_at, moved) VALUES
    ('0b7f5c7e-7d0f-4c57-9d53-2f1f6f0c1a01', 'SOURCE', NULL, NULL),
    ('0b7f5c7e-7d0f-4c57-9d53-2f1f6f0c1a02', 'ROUTE', '2026-12-24T08:54:00Z', 100),
    ('0b7f5c7e-7d0f-4c57-9d53-2f1f6f0c1a03', 'POINTS', '2026-12-24T14:42:21Z', 90);
