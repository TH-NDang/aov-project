package com.wikiaov.community.tournament.internal.statistics.application;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** The public answer about what a player did in the published games they sat in, in every competition. */
public final class PlayerStatisticsViews {
    private PlayerStatisticsViews() {
    }

    /**
     * The games of a player in all, by hero (the most played first) and by competition (the one played in last first).
     */
    public record PlayerStatistics(
            Numbers total,
            List<HeroNumbers> heroes,
            List<CompetitionNumbers> competitions
    ) {
    }

    /**
     * {@code games} are the published games the player sat in, of which their side won {@code wins}. The end-of-game
     * numbers (ADR-061) count only where a stats screen was read: {@code scored} are the games whose kills, deaths and
     * assists are all known, which {@code kills}, {@code deaths} and {@code assists} add up; {@code dealtGames} and
     * {@code takenGames} are those whose damage dealt or taken is known, which {@code damageDealt} and
     * {@code damageTaken} add up.
     */
    public record Numbers(
            int games,
            int wins,
            int scored,
            int kills,
            int deaths,
            int assists,
            int dealtGames,
            long damageDealt,
            int takenGames,
            long damageTaken
    ) {
    }

    /** A hero without an id was recorded by its name only. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record HeroNumbers(
            @Nullable UUID id,
            @Nullable String code,
            String name,
            @Nullable String iconUrl,
            Numbers numbers
    ) {
    }

    /** {@code name} is the one the newest game of the competition was published with. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record CompetitionNumbers(
            UUID id,
            @Nullable String name,
            Numbers numbers
    ) {
    }
}
