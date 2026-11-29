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

    /** What a skill's captured snapshot says of it: the level 1 cooldown the game screen shows and its slot. */
    interface SnapshotFacts {
        String getRevisionId();

        String getSkillKey();

        String getSeconds();

        String getSlot();
    }

    @Query(value = """
            select cast(e.skill_set_revision_id as text) as revisionId, e.skill_key as skillKey,
                case when jsonb_typeof(e.metadata #> '{cooldown,value}') = 'number'
                    then e.metadata #>> '{cooldown,value}' end as seconds,
                case when jsonb_typeof(e.metadata -> 'sourceSlot') = 'number'
                    then e.metadata ->> 'sourceSlot' end as slot
            from hero.hero_skill_effect e
            where e.skill_set_revision_id in (:ids) and e.effect_type = 'SOURCE_SNAPSHOT'
            """, nativeQuery = true)
    List<SnapshotFacts> findSnapshotFacts(Collection<UUID> ids);
}
