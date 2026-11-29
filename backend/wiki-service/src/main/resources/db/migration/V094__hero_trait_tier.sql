-- How strong a kit trait is in a hero compared with the other heroes that have it, from 1 to 5, set by an editor
-- (ADR-040). The tier compares today's kits across heroes, so it is a current value, not part of a skill revision: the
-- Wiki ranks the heroes that show the trait today by it and orders equal tiers by what the kits say.
CREATE TABLE hero.hero_trait_tier (
    trait_code VARCHAR(32) NOT NULL CHECK (trait_code IN (
        'TRUE_DAMAGE', 'PERCENT_HP_DAMAGE', 'MISSING_HP_DAMAGE', 'ARMOR_SHRED',
        'DASH', 'WALL_CROSS', 'UNTARGETABLE', 'STEALTH', 'GLOBAL',
        'CC_IMMUNE', 'CLEANSE', 'SELF_HEAL', 'SHIELD', 'DAMAGE_REDUCTION', 'REVIVE',
        'HARD_CC', 'DISPLACE', 'SILENCE',
        'ALLY_HEAL', 'ALLY_SHIELD', 'ALLY_BUFF', 'VISION')),
    hero_id UUID NOT NULL REFERENCES hero.hero(id),
    tier SMALLINT NOT NULL CHECK (tier BETWEEN 1 AND 5),
    updated_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (trait_code, hero_id)
);
CREATE INDEX ix_hero_trait_tier_hero ON hero.hero_trait_tier(hero_id);
