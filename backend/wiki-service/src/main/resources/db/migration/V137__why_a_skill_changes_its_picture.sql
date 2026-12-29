-- Why a skill turns into a state that changes its icon, and what it does there, per locale. A state without an icon names
-- what the skill is the rest of the time, when it keeps its own.
ALTER TABLE hero.skill_state_icon ALTER COLUMN asset_id DROP NOT NULL;

CREATE UNIQUE INDEX uq_skill_state_icon_own ON hero.skill_state_icon(skill_set_revision_id, skill_key)
    WHERE asset_id IS NULL;

CREATE TABLE hero.skill_state_translation (
    skill_set_revision_id UUID NOT NULL,
    skill_key VARCHAR(64) NOT NULL,
    icon_order INTEGER NOT NULL,
    locale VARCHAR(16) NOT NULL,
    state_condition VARCHAR(200) CHECK (btrim(state_condition) <> '' AND state_condition !~ '[\r\n]'),
    effect VARCHAR(2000) CHECK (btrim(effect) <> ''),
    PRIMARY KEY (skill_set_revision_id, skill_key, icon_order, locale),
    FOREIGN KEY (skill_set_revision_id, skill_key, icon_order) REFERENCES hero.skill_state_icon,
    CHECK (num_nonnulls(state_condition, effect) > 0)
);
CREATE TRIGGER trg_skill_state_translation_immutable BEFORE INSERT OR UPDATE OR DELETE ON hero.skill_state_translation
    FOR EACH ROW EXECUTE FUNCTION hero.guard_section_child('hero_skill_set_revision','skill_set_revision_id');
