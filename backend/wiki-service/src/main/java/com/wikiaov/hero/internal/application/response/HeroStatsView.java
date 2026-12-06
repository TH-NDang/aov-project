package com.wikiaov.hero.internal.application.response;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/** The combat stats every hero of a market shows today, so a reader can see where one hero stands among the others. */
public record HeroStatsView(
        String region,
        List<Hero> heroes
) {

    public record Hero(
            UUID id,
            String code,
            List<Stat> stats
    ) {
    }

    public record Stat(
            String statKey,
            BigDecimal baseValue,
            BigDecimal percentValue,
            BigDecimal growthPerLevel,
            String unit
    ) {
    }
}
