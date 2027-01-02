-- The caps of three stats the academy site does not name, read in the game's training mode on 2027-01-02 (ADR-112):
-- lifesteal and magic lifesteal stop at 100%, resistance at 60%. A cap an editor has already set stays.
INSERT INTO hero.stat_rule (id, stat_key, unit, base_value, cap_value, version, updated_at)
VALUES
    (gen_random_uuid(), 'PHYSICAL_LIFESTEAL', 'PERCENT', 0, 100, 1, now()),
    (gen_random_uuid(), 'MAGIC_LIFESTEAL', 'PERCENT', 0, 100, 1, now()),
    (gen_random_uuid(), 'TENACITY', 'PERCENT', 0, 60, 1, now())
ON CONFLICT (stat_key) DO UPDATE
SET cap_value = EXCLUDED.cap_value,
    version = stat_rule.version + 1,
    updated_at = EXCLUDED.updated_at
WHERE stat_rule.cap_value IS NULL AND stat_rule.unit = EXCLUDED.unit;
