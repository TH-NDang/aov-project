package com.wikiaov.hero.internal.shop.persistence;

import com.wikiaov.hero.internal.shop.persistence.entity.HeroShopPriceRow;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface HeroShopPriceRepository extends JpaRepository<HeroShopPriceRow, HeroShopPriceRow.Key> {
    /** Every market's steps of one hero, newest first within each market. */
    List<HeroShopPriceRow> findByHeroIdOrderByRegionCodeAscCapturedOnDesc(UUID heroId);

    List<HeroShopPriceRow> findByRegionCodeAndNeedsReviewFalseOrderByHeroIdAscCapturedOnDesc(String regionCode);
}
