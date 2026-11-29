-- ADR-029, 2026-11-29: a 23rd trait, SUPPRESS, for control that holds even through Purify and the release of the
-- support items, marked skill by skill. It joins the fixed list in the skill traits and in the trait orders.
ALTER TABLE hero.hero_skill_trait DROP CONSTRAINT hero_skill_trait_trait_code_check;
ALTER TABLE hero.hero_skill_trait ADD CONSTRAINT hero_skill_trait_trait_code_check CHECK (trait_code IN (
    'TRUE_DAMAGE', 'PERCENT_HP_DAMAGE', 'MISSING_HP_DAMAGE', 'ARMOR_SHRED',
    'DASH', 'WALL_CROSS', 'UNTARGETABLE', 'STEALTH', 'GLOBAL',
    'CC_IMMUNE', 'CLEANSE', 'SELF_HEAL', 'SHIELD', 'DAMAGE_REDUCTION', 'REVIVE',
    'HARD_CC', 'SUPPRESS', 'DISPLACE', 'SILENCE',
    'ALLY_HEAL', 'ALLY_SHIELD', 'ALLY_BUFF', 'VISION'));

ALTER TABLE hero.hero_trait_order DROP CONSTRAINT hero_trait_order_trait_code_check;
ALTER TABLE hero.hero_trait_order ADD CONSTRAINT hero_trait_order_trait_code_check CHECK (trait_code IN (
    'TRUE_DAMAGE', 'PERCENT_HP_DAMAGE', 'MISSING_HP_DAMAGE', 'ARMOR_SHRED',
    'DASH', 'WALL_CROSS', 'UNTARGETABLE', 'STEALTH', 'GLOBAL',
    'CC_IMMUNE', 'CLEANSE', 'SELF_HEAL', 'SHIELD', 'DAMAGE_REDUCTION', 'REVIVE',
    'HARD_CC', 'SUPPRESS', 'DISPLACE', 'SILENCE',
    'ALLY_HEAL', 'ALLY_SHIELD', 'ALLY_BUFF', 'VISION'));
