package com.wikiaov.community.tournament.internal.forecasts.domain;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * How often heroes are picked or banned in the drafts of the last weeks: the tier teams give them, which moves with a
 * patch long before results tell who gained from it.
 */
final class Demand {
    private static final double HALF_LIFE_SECONDS = Duration.ofDays(45).toSeconds();
    /** The logarithm of the share of drafts a picked hero is usually part of, about 27 in 100. */
    private static final double USUAL = -1.3;

    /** Drafts by the weight they had when they were played: later ones weigh more, so older ones fade beside them. */
    private final Map<UUID, Double> drafts = new HashMap<>();
    private double games;
    private @Nullable Instant start;

    /** Above 0 for a hero teams want more than usual; a hero nobody drafted lately stands well below. */
    double of(UUID hero, Instant at) {
        double weight = weight(at);

        // As if every hero had been in one of ten drafts already, so the first games of all do not decide it.
        return Math.log((drafts.getOrDefault(hero, 0d) + weight) / (games + 10 * weight)) - USUAL;
    }

    void learn(Draft draft, Instant at) {
        if (start == null) {
            start = at;
        }
        double weight = weight(at);
        games += weight;
        Stream.of(draft.heroesA(), draft.heroesB(), draft.bans()).flatMap(List::stream)
                .forEach(hero -> drafts.merge(hero, weight, Double::sum));
    }

    private double weight(Instant at) {
        return start == null ? 1 : Math.pow(2, Duration.between(start, at).toSeconds() / HALF_LIFE_SECONDS);
    }
}
