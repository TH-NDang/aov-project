package com.wikiaov.hero.internal.application.response;

import com.wikiaov.hero.internal.shop.domain.HeroAvailability;
import com.wikiaov.hero.internal.shop.domain.SkinAcquisitionMethod;
import java.time.LocalDate;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * Shop facts for one market on one day: {@code price} and {@code skins} are what held then, and {@code otherMarkets} is
 * the hero's price elsewhere, which never stands in for a missing one here (ADR-072). Admin responses also carry every
 * dated step; public responses leave out the history, what still waits for review, and the editors' notes.
 */
public record HeroShopView(
        String region,
        LocalDate at,
        Price price,
        List<SkinAcquisition> skins,
        List<MarketPrice> otherMarkets,
        List<Price> priceHistory,
        List<SkinAcquisition> skinHistory
) {
    /** What another market asked for the hero on the same day; a market with no recorded price is left out. */
    public record MarketPrice(
            String region,
            Price price
    ) {
    }

    public record Price(
            HeroAvailability availability,
            Integer goldPrice,
            Integer voucherPrice,
            LocalDate capturedOn,
            Boolean needsReview,
            String note,
            @Nullable String sourceUrl
    ) {
    }

    public record SkinAcquisition(
            String skinKey,
            SkinAcquisitionMethod method,
            Integer voucherPrice,
            String eventName,
            LocalDate capturedOn,
            Boolean needsReview,
            String note,
            @Nullable String sourceUrl
    ) {
    }
}
