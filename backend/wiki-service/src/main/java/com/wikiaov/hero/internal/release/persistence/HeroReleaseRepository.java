package com.wikiaov.hero.internal.release.persistence;

import com.wikiaov.hero.internal.release.persistence.entity.HeroRelease;
import java.time.LocalDate;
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

    /** The markets where each skin of these heroes was out by {@code day}. */
    @Query("""
            SELECT r.heroId AS heroId, r.skinKey AS skinKey, r.regionCode AS regionCode
            FROM HeroRelease r
            WHERE r.heroId IN :heroIds AND r.skinKey IS NOT NULL AND r.releasedOn <= :day
            """)
    List<ReleasedSkin> findReleasedSkins(@Param("heroIds") Collection<UUID> heroIds, @Param("day") LocalDate day);

    /** Every release of one market. */
    List<HeroRelease> findByRegionCode(String regionCode);

    /** Every hero's own release of one market, skins left out. */
    List<HeroRelease> findByRegionCodeAndSkinKeyIsNullOrderByHeroId(String regionCode);

    @Query("SELECT r FROM HeroRelease r WHERE r.heroId = :heroId AND r.regionCode = :region AND r.skinKey IS NULL")
    Optional<HeroRelease> findHeroRelease(@Param("heroId") UUID heroId, @Param("region") String region);

    Optional<HeroRelease> findByHeroIdAndSkinKeyAndRegionCode(UUID heroId, String skinKey, String regionCode);

    /** A skin that came out in a market. */
    interface ReleasedSkin {
        UUID getHeroId();

        String getSkinKey();

        String getRegionCode();
    }
}
