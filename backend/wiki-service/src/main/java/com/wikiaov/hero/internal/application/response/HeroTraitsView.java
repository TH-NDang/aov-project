package com.wikiaov.hero.internal.application.response;

import java.util.List;
import java.util.UUID;

/** Every trait with the heroes of a market that have it, strongest first (ADR-029, ADR-040). */
public record HeroTraitsView(
        String region,
        List<Trait> traits
) {

    public record Trait(
            String code,
            List<Hero> heroes
    ) {
    }

    /**
     * A hero with the trait.
     *
     * @param rank where the hero stands among the heroes with the trait, 1 the strongest, as an editor ordered them;
     *             {@code null} until the hero is placed
     */
    public record Hero(
            UUID id,
            String code,
            Integer rank
    ) {
    }
}
