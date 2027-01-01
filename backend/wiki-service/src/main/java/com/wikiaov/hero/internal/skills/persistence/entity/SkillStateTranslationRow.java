package com.wikiaov.hero.internal.skills.persistence.entity;

import com.wikiaov.platform.AssignedIdentifierEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;

/** Why a skill turns into a state and what it does there, in one locale. Written once with its revision. */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(schema = "hero", name = "skill_state_translation")
@IdClass(SkillStateTranslationRow.Key.class)
public class SkillStateTranslationRow extends AssignedIdentifierEntity<SkillStateTranslationRow.Key> {
    @Id
    private UUID skillSetRevisionId;

    @Id
    private String skillKey;

    @Id
    private int iconOrder;

    @Id
    private String locale;

    private @Nullable String stateCondition;

    private @Nullable String effect;

    public static SkillStateTranslationRow of(UUID skillSetRevisionId, String skillKey, int iconOrder, String locale,
            @Nullable String stateCondition, @Nullable String effect) {
        var row = new SkillStateTranslationRow();
        row.skillSetRevisionId = skillSetRevisionId;
        row.skillKey = skillKey;
        row.iconOrder = iconOrder;
        row.locale = locale;
        row.stateCondition = stateCondition;
        row.effect = effect;
        return row;
    }

    @Override
    public Key getId() {
        return new Key(skillSetRevisionId, skillKey, iconOrder, locale);
    }

    @NoArgsConstructor
    @AllArgsConstructor
    @EqualsAndHashCode
    public static class Key implements Serializable {
        public UUID skillSetRevisionId;
        public String skillKey;
        public int iconOrder;
        public String locale;
    }
}
