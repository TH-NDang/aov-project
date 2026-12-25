package com.wikiaov.community.tournament.internal.forecasts.domain;

import java.util.UUID;

/** How much a hero adds to the side that plays it, on the scale of {@link Strengths}; 0 for an average hero. */
public record HeroStrength(
        UUID heroId,
        double strength
) {
}
