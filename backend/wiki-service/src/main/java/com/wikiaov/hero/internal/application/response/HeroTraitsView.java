package com.wikiaov.hero.internal.application.response;

import java.util.List;
import java.util.UUID;

/** Every trait with the heroes of a market that have it, strongest first (ADR-029, ADR-039). */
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
     * @param rank where the hero stands among the heroes with the trait, 1 the strongest, equal heroes sharing a rank;
     *             {@code null} until an editor gives a tier
     * @param tier how strong the trait is in the kit, from 1 to 5, as an editor gave it; {@code null} when none
     */
    public record Hero(
            UUID id,
            String code,
            Integer rank,
            Integer tier
    ) {
    }
}
