-- ADR-068: the ranking boards' "wins more often against" portraits are no longer kept (owner 22/12/2026). The screenshots
-- they were read from stay in the source files. Every remaining metric is a tier or a number, so the hero column goes.
DELETE FROM hero.ranking_snapshot_value WHERE metric IN ('COUNTER_1', 'COUNTER_2', 'COUNTER_3');

ALTER TABLE hero.ranking_snapshot_value
    DROP CONSTRAINT ranking_snapshot_value_kind,
    DROP CONSTRAINT ranking_snapshot_value_present,
    DROP CONSTRAINT ranking_snapshot_value_metric_check;
ALTER TABLE hero.ranking_snapshot_value DROP COLUMN hero_value;
ALTER TABLE hero.ranking_snapshot_value
    ADD CONSTRAINT ranking_snapshot_value_metric_check CHECK (metric IN ('TIER', 'WIN_RATE', 'PICK_RATE', 'BAN_RATE',
        'DAMAGE_DEALT', 'KILLS', 'GOLD', 'DAMAGE_TAKEN', 'ASSISTS')),
    -- Each metric uses exactly one value column.
    ADD CONSTRAINT ranking_snapshot_value_kind CHECK (CASE
        WHEN metric = 'TIER' THEN number_value IS NULL ELSE tier_value IS NULL END),
    -- A gap can only leave review by entering a value.
    ADD CONSTRAINT ranking_snapshot_value_present CHECK (needs_review OR number_value IS NOT NULL
        OR tier_value IS NOT NULL);

-- The confirmed snapshots of a market in the order they were captured, read as one series.
CREATE INDEX ranking_snapshot_confirmed_idx ON hero.ranking_snapshot (mode_code, region_code, captured_at DESC)
    WHERE confirmed_at IS NOT NULL;
