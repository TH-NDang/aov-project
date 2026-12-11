package com.wikiaov.hero.internal.application.response;

import java.util.List;
import java.util.UUID;

/**
 * What every hero's kit says about the damage it deals, for checking builds against the hero (ADR-054). Each list
 * holds the keys of the skills that show the fact.
 */
public record HeroKitsView(
        String region,
        List<Hero> heroes
) {

    public record Hero(
            UUID id,
            String code,
            List<String> roles,
            List<String> attackScaling,
            List<String> magicScaling,
            List<String> physicalDamage,
            List<String> magicDamage,
            List<String> trueDamage
    ) {
    }
}
