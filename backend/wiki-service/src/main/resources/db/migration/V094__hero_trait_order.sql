-- Where an editor places each hero among the heroes that have a kit trait, 1 the strongest (ADR-040). The order
-- compares today's kits across heroes, so it is a current value, not part of a skill revision. The Wiki ranks the
-- heroes that show the trait today by it; a hero without a place has no rank. Saving a trait replaces its whole order,
-- so the place is checked unique only when the transaction ends.
CREATE TABLE hero.hero_trait_order (
    trait_code VARCHAR(32) NOT NULL CHECK (trait_code IN (
        'TRUE_DAMAGE', 'PERCENT_HP_DAMAGE', 'MISSING_HP_DAMAGE', 'ARMOR_SHRED',
        'DASH', 'WALL_CROSS', 'UNTARGETABLE', 'STEALTH', 'GLOBAL',
        'CC_IMMUNE', 'CLEANSE', 'SELF_HEAL', 'SHIELD', 'DAMAGE_REDUCTION', 'REVIVE',
        'HARD_CC', 'DISPLACE', 'SILENCE',
        'ALLY_HEAL', 'ALLY_SHIELD', 'ALLY_BUFF', 'VISION')),
    hero_id UUID NOT NULL REFERENCES hero.hero(id),
    position INTEGER NOT NULL CHECK (position >= 1),
    updated_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (trait_code, hero_id),
    CONSTRAINT uq_hero_trait_order_position UNIQUE (trait_code, position) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX ix_hero_trait_order_hero ON hero.hero_trait_order(hero_id);
