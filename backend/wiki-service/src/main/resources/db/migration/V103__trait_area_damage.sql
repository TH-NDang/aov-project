-- ADR-029, 2026-12-03: the owner asked for an area damage trait while reviewing Hayate and Ignis, for a skill that
-- hits every enemy in a zone or around the hero. Published rows cannot change, so earlier heroes get it through new
-- revisions in the Admin.
ALTER TABLE hero.hero_skill_trait DROP CONSTRAINT hero_skill_trait_trait_code_check;
ALTER TABLE hero.hero_skill_trait ADD CONSTRAINT hero_skill_trait_trait_code_check CHECK (trait_code IN (
    'TRUE_DAMAGE', 'PERCENT_HP_DAMAGE', 'MISSING_HP_DAMAGE', 'ARMOR_SHRED', 'BURST', 'SUSTAINED_DAMAGE', 'AREA_DAMAGE',
    'SELF_BUFF',
    'DASH', 'LEAP', 'CHARGE', 'WALL_CROSS', 'UNTARGETABLE', 'STEALTH', 'GLOBAL',
    'CC_IMMUNE', 'CLEANSE', 'SELF_HEAL', 'LIFESTEAL', 'SHIELD', 'DAMAGE_REDUCTION', 'INVULNERABLE', 'REVIVE',
    'HARD_CC', 'SUPPRESS', 'DISPLACE', 'PULL', 'SILENCE',
    'ALLY_HEAL', 'ALLY_SHIELD', 'ALLY_BUFF', 'VISION',
    'NO_MANA', 'FAST_ULTIMATE', 'COOLDOWN_RESET',
    'POKE', 'HIT_AND_RUN', 'ENGAGE', 'KITE', 'SUMMON', 'FORM_SHIFT'));
