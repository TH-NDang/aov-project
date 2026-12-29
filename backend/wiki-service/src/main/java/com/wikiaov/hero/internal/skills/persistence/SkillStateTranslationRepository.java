package com.wikiaov.hero.internal.skills.persistence;

import com.wikiaov.hero.internal.skills.persistence.entity.SkillStateTranslationRow;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SkillStateTranslationRepository
        extends
            JpaRepository<SkillStateTranslationRow, SkillStateTranslationRow.Key> {
    List<SkillStateTranslationRow> findBySkillSetRevisionIdIn(Collection<UUID> ids, Sort sort);
}
