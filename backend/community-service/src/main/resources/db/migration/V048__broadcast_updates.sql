-- Running tournaments keep themselves up to date from the YouTube channels that broadcast them (ADR-049, spec 04
-- section on running tournaments). One row per tournament that was read or set in Admin: whether it is read, extra
-- words that name it in titles, and what the last reading found and changed. A tournament without a row is read
-- while it is played.
CREATE TABLE tournament.broadcast_follow (
    tournament_id uuid PRIMARY KEY REFERENCES tournament.tournament(id) ON DELETE CASCADE,
    version bigint NOT NULL DEFAULT 0,
    enabled boolean NOT NULL DEFAULT true,
    tags jsonb NOT NULL DEFAULT '[]',
    checked_at timestamptz,
    changed_at timestamptz,
    report jsonb,
    updated_at timestamptz NOT NULL
);
