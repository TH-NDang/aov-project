package com.wikiaov.hero.internal.shop.persistence;

import com.wikiaov.hero.internal.shop.domain.SkinAcquisitionMethod;
import com.wikiaov.hero.internal.shop.persistence.entity.SkinAcquisitionRow;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SkinAcquisitionRepository extends JpaRepository<SkinAcquisitionRow, SkinAcquisitionRow.Key> {
    List<SkinAcquisitionRow> findByHeroIdAndRegionCodeOrderBySkinKeyAscCapturedOnDesc(UUID heroId, String regionCode);

    List<SkinAcquisitionRow> findByHeroIdInAndRegionCodeAndNeedsReviewFalseOrderByHeroIdAscSkinKeyAscCapturedOnDesc(
            Collection<UUID> heroIds, String regionCode);

    /** Every market's reviewed steps of these heroes' skins, newest first within each market of a skin. */
    @Query("""
            SELECT a.heroId AS heroId, a.skinKey AS skinKey, a.regionCode AS regionCode,
                a.method AS method
            FROM SkinAcquisitionRow a
            WHERE a.heroId IN :heroIds AND a.needsReview = FALSE AND a.capturedOn <= :day
            ORDER BY a.heroId, a.skinKey, a.regionCode, a.capturedOn DESC
            """)
    List<MarketStep> findMarketSteps(@Param("heroIds") Collection<UUID> heroIds, @Param("day") LocalDate day);

    /** One reviewed step of a skin in a market, without its price and notes. */
    interface MarketStep {
        UUID getHeroId();

        String getSkinKey();

        String getRegionCode();

        SkinAcquisitionMethod getMethod();
    }
}
