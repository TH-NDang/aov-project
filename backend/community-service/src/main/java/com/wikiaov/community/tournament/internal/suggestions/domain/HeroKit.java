package com.wikiaov.community.tournament.internal.suggestions.domain;

import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

/**
 * What the wiki says a hero is: its classes ({@code MARKSMAN}, {@code MAGE}...), the lanes it is played in and the
 * traits of its kit ({@code DASH}, {@code HARD_CC}...). Two heroes that share these play alike and are built alike.
 */
public record HeroKit(
        UUID heroId,
        Set<String> roles,
        Set<String> positions,
        Set<String> traits
) {
    private static final double ROLES = 0.5;
    private static final double TRAITS = 0.3;
    private static final double POSITIONS = 0.2;

    public HeroKit {
        roles = roles == null ? Set.of() : Set.copyOf(roles);
        positions = positions == null ? Set.of() : Set.copyOf(positions);
        traits = traits == null ? Set.of() : Set.copyOf(traits);
    }

    /**
     * How alike two heroes are, from 0 to 1: their classes weigh most, then the traits of their kits, then their lanes.
     * A part either hero lacks is left out of the measure. Heroes without a class in common are not alike at all.
     */
    public double likeness(HeroKit other) {
        if (!sharesRole(other)) {
            return 0;
        }

        double weight = ROLES;
        double total = ROLES * overlap(roles, other.roles);
        if (!traits.isEmpty() && !other.traits.isEmpty()) {
            weight += TRAITS;
            total += TRAITS * overlap(traits, other.traits);
        }
        if (!positions.isEmpty() && !other.positions.isEmpty()) {
            weight += POSITIONS;
            total += POSITIONS * overlap(positions, other.positions);
        }
        return total / weight;
    }

    public boolean sharesRole(HeroKit other) {
        return !Collections.disjoint(roles, other.roles);
    }

    /** The share of what the two sets hold that both hold. */
    private static double overlap(Set<String> one, Set<String> other) {
        var union = new HashSet<>(one);
        union.addAll(other);
        if (union.isEmpty()) {
            return 0;
        }

        var common = new HashSet<>(one);
        common.retainAll(other);
        return (double) common.size() / union.size();
    }
}
