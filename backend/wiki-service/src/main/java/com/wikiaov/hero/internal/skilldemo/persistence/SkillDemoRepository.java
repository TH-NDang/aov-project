package com.wikiaov.hero.internal.skilldemo.persistence;

import com.wikiaov.hero.internal.skilldemo.persistence.entity.SkillDemo;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

/** The clips that show the abilities of heroes. */
public interface SkillDemoRepository extends JpaRepository<SkillDemo, UUID> {
    List<SkillDemo> findByHeroIdOrderByPositionAscDemoKeyAsc(UUID heroId);

    Optional<SkillDemo> findByHeroIdAndDemoKey(UUID heroId, String demoKey);

    @Query("select d from SkillDemo d where d.videoAssetId = :assetId or d.stillAssetId = :assetId")
    List<SkillDemo> findByAsset(UUID assetId);
}
