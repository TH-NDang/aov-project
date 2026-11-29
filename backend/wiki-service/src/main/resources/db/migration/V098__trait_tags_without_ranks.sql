-- ADR-029, 2026-11-29: traits are tags only. The hand order of heroes within a trait (V094, ADR-040) is dropped with
-- its ranks, and eleven traits join the fixed list: burst and sustained damage, the tempo of a kit (no mana, a fast
-- ultimate, cooldowns that reset on a takedown) and how a hero plays (poke, hit and run, engage, kite, summons, form
-- changes).
DROP TABLE hero.hero_trait_order;

ALTER TABLE hero.hero_skill_trait DROP CONSTRAINT hero_skill_trait_trait_code_check;
ALTER TABLE hero.hero_skill_trait ADD CONSTRAINT hero_skill_trait_trait_code_check CHECK (trait_code IN (
    'TRUE_DAMAGE', 'PERCENT_HP_DAMAGE', 'MISSING_HP_DAMAGE', 'ARMOR_SHRED', 'BURST', 'SUSTAINED_DAMAGE',
    'DASH', 'WALL_CROSS', 'UNTARGETABLE', 'STEALTH', 'GLOBAL',
    'CC_IMMUNE', 'CLEANSE', 'SELF_HEAL', 'SHIELD', 'DAMAGE_REDUCTION', 'REVIVE',
    'HARD_CC', 'SUPPRESS', 'DISPLACE', 'SILENCE',
    'ALLY_HEAL', 'ALLY_SHIELD', 'ALLY_BUFF', 'VISION',
    'NO_MANA', 'FAST_ULTIMATE', 'COOLDOWN_RESET',
    'POKE', 'HIT_AND_RUN', 'ENGAGE', 'KITE', 'SUMMON', 'FORM_SHIFT'));
