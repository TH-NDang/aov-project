package com.wikiaov.community.tournament.internal.forecasts.domain;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * What the matches before a match say about it: how far side A stands above side B and how unsure that is.
 * {@code gamesA} and {@code gamesB} are how many games each team was seen in before. {@code played} are its recorded
 * games in order, the last one without a winner while it is under way; {@code winnerId} is absent while the match is
 * open.
 */
public record Forecast(
        UUID competitionId,
        String key,
        Instant at,
        UUID teamAId,
        UUID teamBId,
        int bestOf,
        Lead lead,
        double variance,
        int gamesA,
        int gamesB,
        List<Played> played,
        @Nullable UUID winnerId
) {
    /** A team seen in fewer games than this may stand far from where it looks. */
    private static final int FEW_GAMES = 10;

    /** A recorded game, with what its heroes were worth when it was played; none before all ten are known. */
    public record Played(
            UUID id,
            int number,
            List<HeroStrength> heroesA,
            List<HeroStrength> heroesB,
            boolean drafted,
            @Nullable UUID winnerId
    ) {
        /** How much more the heroes of side A add than those of side B. */
        public double draft() {
            return sum(heroesA) - sum(heroesB);
        }

        private static double sum(List<HeroStrength> heroes) {
            return heroes.stream().mapToDouble(HeroStrength::strength).sum();
        }
    }

    public Outlook outlook() {
        return Outlook.of(lead.total(), variance);
    }

    /** What would be to expect of the match had a part of the lead not been there. */
    public Outlook without(double part) {
        return Outlook.of(lead.total() - part, variance);
    }

    public boolean fewGames() {
        return Math.min(gamesA, gamesB) < FEW_GAMES;
    }

    public UUID favouriteId() {
        return lead.total() >= 0 ? teamAId : teamBId;
    }

    /** The match is decided and the team ahead before it won. */
    public boolean right() {
        return favouriteId().equals(winnerId);
    }
}
