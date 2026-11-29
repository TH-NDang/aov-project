package com.wikiaov.hero.internal.skills.persistence;

import com.wikiaov.hero.internal.skills.persistence.entity.SkillEffectRow;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface SkillEffectRepository extends JpaRepository<SkillEffectRow, SkillEffectRow.Key> {
    List<SkillEffectRow> findBySkillSetRevisionIdIn(Collection<UUID> ids, Sort sort);

    /** The level 1 cooldown the game screen shows for a skill, read from its captured snapshot. */
    interface Cooldown {
        String getRevisionId();

        String getSkillKey();

        String getSeconds();
    }

    @Query(value = """
            select cast(e.skill_set_revision_id as text) as revisionId, e.skill_key as skillKey,
                e.metadata #>> '{cooldown,value}' as seconds
            from hero.hero_skill_effect e
            where e.skill_set_revision_id in (:ids) and e.effect_type = 'SOURCE_SNAPSHOT'
                and jsonb_typeof(e.metadata #> '{cooldown,value}') = 'number'
            """, nativeQuery = true)
    List<Cooldown> findCooldowns(Collection<UUID> ids);
}
