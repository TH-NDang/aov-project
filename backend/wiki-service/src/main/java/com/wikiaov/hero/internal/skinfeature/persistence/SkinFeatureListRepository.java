package com.wikiaov.hero.internal.skinfeature.persistence;

import com.wikiaov.hero.internal.skinfeature.persistence.entity.SkinFeatureList;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SkinFeatureListRepository extends JpaRepository<SkinFeatureList, UUID> {
    /** Every skin list of one hero in one market. */
    List<SkinFeatureList> findByHeroIdAndRegionCodeOrderBySkinKey(UUID heroId, String regionCode);

    List<SkinFeatureList> findByHeroIdInAndRegionCode(Collection<UUID> heroIds, String regionCode);

    Optional<SkinFeatureList> findByHeroIdAndSkinKeyAndRegionCode(UUID heroId, String skinKey, String regionCode);
}
