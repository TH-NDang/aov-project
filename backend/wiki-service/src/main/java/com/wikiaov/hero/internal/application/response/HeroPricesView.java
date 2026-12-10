package com.wikiaov.hero.internal.application.response;

import com.wikiaov.hero.internal.shop.domain.HeroAvailability;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** What every hero of a market costs on {@code at}, so the hero library can show and order the prices. */
public record HeroPricesView(
        String region,
        LocalDate at,
        List<Entry> prices
) {
    public record Entry(
            UUID heroId,
            HeroAvailability availability,
            Integer goldPrice,
            Integer voucherPrice,
            LocalDate capturedOn
    ) {
    }
}
