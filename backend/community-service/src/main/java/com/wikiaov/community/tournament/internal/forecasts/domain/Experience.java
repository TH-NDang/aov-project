package com.wikiaov.community.tournament.internal.forecasts.domain;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * How many games the players of a team have behind them, whichever team they played them for. It tells most about a team
 * hardly seen before, whose own results say little yet. A player's tenth game teaches more than the hundredth, so games
 * count by their logarithm.
 */
final class Experience {
    /** What a line-up usually has, so that a team with nothing known about its players counts as a usual one. */
    private static final double USUAL = 3.39;
    /** With fewer players known, the others may be of another kind. */
    private static final int ENOUGH = 3;

    private final Map<UUID, Integer> games = new HashMap<>();
    private final Map<UUID, List<UUID>> lineups = new HashMap<>();

    /** Above 0 for more games than usual. {@code starters} are the roster's; without them the last line-up counts. */
    double of(UUID teamId, List<UUID> starters) {
        var players = starters.isEmpty() ? lineups.getOrDefault(teamId, List.of()) : starters;
        if (players.size() < ENOUGH) {
            return 0;
        }

        return players.stream().mapToDouble(player -> Math.log1p(games.getOrDefault(player, 0))).average().orElse(USUAL)
                - USUAL;
    }

    void learn(ForecastGame.Lineup lineup) {
        lineup.players().forEach(player -> games.merge(player, 1, Integer::sum));
        if (lineup.players().size() >= ENOUGH) {
            lineups.put(lineup.teamId(), lineup.players());
        }
    }
}
