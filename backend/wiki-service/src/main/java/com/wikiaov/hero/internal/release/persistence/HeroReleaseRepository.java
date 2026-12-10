package com.wikiaov.hero.internal.release.persistence;

import com.wikiaov.hero.internal.release.persistence.entity.HeroRelease;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface HeroReleaseRepository extends JpaRepository<HeroRelease, UUID> {
    /** The hero's own release and each of its skins' in one market. */
    List<HeroRelease> findByHeroIdAndRegionCode(UUID heroId, String regionCode);

    List<HeroRelease> findByHeroIdInAndRegionCode(Collection<UUID> heroIds, String regionCode);

    /** Every release of one market. */
    List<HeroRelease> findByRegionCode(String regionCode);

    /** Every hero's own release of one market, skins left out. */
    List<HeroRelease> findByRegionCodeAndSkinKeyIsNullOrderByHeroId(String regionCode);

    @Query("SELECT r FROM HeroRelease r WHERE r.heroId = :heroId AND r.regionCode = :region AND r.skinKey IS NULL")
    Optional<HeroRelease> findHeroRelease(@Param("heroId") UUID heroId, @Param("region") String region);

    Optional<HeroRelease> findByHeroIdAndSkinKeyAndRegionCode(UUID heroId, String skinKey, String regionCode);
}
