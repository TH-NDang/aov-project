-- ADR-029, 2026-12-01: the owner tells movement apart as a dash, a leap and a charge, each with its own trait, and
-- whether one crosses walls stays its own trait. Invulnerable is taking no damage for a moment, kept apart from a
-- revive and from damage reduction. A pull gets its own trait, so DISPLACE keeps its code and now means a knock back.
-- Published rows cannot change, so tags already saved move to the new codes through new revisions in the Admin.
ALTER TABLE hero.hero_skill_trait DROP CONSTRAINT hero_skill_trait_trait_code_check;
ALTER TABLE hero.hero_skill_trait ADD CONSTRAINT hero_skill_trait_trait_code_check CHECK (trait_code IN (
    'TRUE_DAMAGE', 'PERCENT_HP_DAMAGE', 'MISSING_HP_DAMAGE', 'ARMOR_SHRED', 'BURST', 'SUSTAINED_DAMAGE', 'SELF_BUFF',
    'DASH', 'LEAP', 'CHARGE', 'WALL_CROSS', 'UNTARGETABLE', 'STEALTH', 'GLOBAL',
    'CC_IMMUNE', 'CLEANSE', 'SELF_HEAL', 'LIFESTEAL', 'SHIELD', 'DAMAGE_REDUCTION', 'INVULNERABLE', 'REVIVE',
    'HARD_CC', 'SUPPRESS', 'DISPLACE', 'PULL', 'SILENCE',
    'ALLY_HEAL', 'ALLY_SHIELD', 'ALLY_BUFF', 'VISION',
    'NO_MANA', 'FAST_ULTIMATE', 'COOLDOWN_RESET',
    'POKE', 'HIT_AND_RUN', 'ENGAGE', 'KITE', 'SUMMON', 'FORM_SHIFT'));
