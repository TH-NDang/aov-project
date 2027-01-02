package com.wikiaov.community.community.internal.library.domain;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Whom a player's-view video follows and through which recorded match (ADR-111), as the published games name them.
 *
 * @param match null while it is not certain which of the player's matches the video shows
 */
public record PlayerMatch(
        UUID playerId,
        String playerName,
        @Nullable PlayedMatch match
) {
    /**
     * @param teams the two teams, the player's first
     * @param games the numbers of the games the video shows; empty when it does not say
     */
    public record PlayedMatch(
            UUID seriesId,
            UUID competitionId,
            String competitionName,
            Instant playedAt,
            List<PlayedTeam> teams,
            List<Integer> games
    ) {
        public PlayedMatch {
            teams = teams == null ? List.of() : List.copyOf(teams);
            games = games == null ? List.of() : List.copyOf(games);
        }
    }

    public record PlayedTeam(
            UUID id,
            String name,
            @Nullable String shortName,
            @Nullable String logoUrl,
            @Nullable String logoDarkUrl
    ) {
    }
}
