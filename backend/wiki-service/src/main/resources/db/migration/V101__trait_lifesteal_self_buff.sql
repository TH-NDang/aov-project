-- ADR-029, 2026-12-01: two traits join the fixed list, as the owner chose while reviewing heroes A to Z. Lifesteal is
-- health won back by hitting enemies, kept apart from a heal that needs no hit; a self buff raises the hero's own damage
-- for a while, kept apart from damage that lasts through a long fight.
ALTER TABLE hero.hero_skill_trait DROP CONSTRAINT hero_skill_trait_trait_code_check;
ALTER TABLE hero.hero_skill_trait ADD CONSTRAINT hero_skill_trait_trait_code_check CHECK (trait_code IN (
    'TRUE_DAMAGE', 'PERCENT_HP_DAMAGE', 'MISSING_HP_DAMAGE', 'ARMOR_SHRED', 'BURST', 'SUSTAINED_DAMAGE', 'SELF_BUFF',
    'DASH', 'WALL_CROSS', 'UNTARGETABLE', 'STEALTH', 'GLOBAL',
    'CC_IMMUNE', 'CLEANSE', 'SELF_HEAL', 'LIFESTEAL', 'SHIELD', 'DAMAGE_REDUCTION', 'REVIVE',
    'HARD_CC', 'SUPPRESS', 'DISPLACE', 'SILENCE',
    'ALLY_HEAL', 'ALLY_SHIELD', 'ALLY_BUFF', 'VISION',
    'NO_MANA', 'FAST_ULTIMATE', 'COOLDOWN_RESET',
    'POKE', 'HIT_AND_RUN', 'ENGAGE', 'KITE', 'SUMMON', 'FORM_SHIFT'));
