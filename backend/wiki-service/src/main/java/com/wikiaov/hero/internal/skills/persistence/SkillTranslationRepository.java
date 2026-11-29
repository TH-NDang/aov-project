package com.wikiaov.hero.internal.skills.persistence;

import com.wikiaov.hero.internal.skills.persistence.entity.SkillTranslationRow;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface SkillTranslationRepository extends JpaRepository<SkillTranslationRow, SkillTranslationRow.Key> {
    List<SkillTranslationRow> findBySkillSetRevisionIdIn(Collection<UUID> ids, Sort sort);

    /** A skill's name in one language, without the long texts. */
    interface Name {
        String getRevisionId();

        String getSkillKey();

        String getLocale();

        String getName();
    }

    @Query(value = """
            select cast(t.skill_set_revision_id as text) as revisionId, t.skill_key as skillKey, t.locale as locale,
                t.name as name
            from hero.hero_skill_translation t
            where t.skill_set_revision_id in (:ids)
            order by t.locale
            """, nativeQuery = true)
    List<Name> findNames(Collection<UUID> ids);
}
