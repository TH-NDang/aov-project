package com.wikiaov.community.tournament.internal.statistics.application;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.Lane;
import com.wikiaov.community.tournament.internal.statistics.application.PlayerStatisticsViews.Peers;
import com.wikiaov.community.tournament.internal.statistics.application.PlayerStatisticsViews.Standing;
import com.wikiaov.community.tournament.internal.statistics.domain.LaneScore;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.ToDoubleFunction;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/**
 * The players of each lane with their averages, to tell whether a number is high or low. A player belongs to the lane
 * they played most of their read games in, with the games of every lane, since kills and assists differ far more
 * between lanes than between players of one. Too few games say nothing about a player, and too few players nothing
 * about a lane.
 */
final class LaneField {
    static final int LEAST_GAMES = 5;
    static final int LEAST_PLAYERS = 10;
    static final LaneField EMPTY = new LaneField(Map.of());

    private final Map<UUID, Player> players;

    private LaneField(Map<UUID, Player> players) {
        this.players = players;
    }

    static LaneField of(List<LaneScore> scores) {
        return new LaneField(scores.stream().collect(Collectors.groupingBy(LaneScore::playerId)).entrySet().stream()
                .map(entry -> Player.of(entry.getKey(), entry.getValue()))
                .filter(player -> player.games >= LEAST_GAMES)
                .collect(Collectors.toMap(Player::id, player -> player)));
    }

    /** Null for a player read in too few games, or in a lane with too few players to be set against. */
    @Nullable
    Peers peersOf(UUID playerId) {
        var own = players.get(playerId);
        if (own == null) {
            return null;
        }
        var lane = players.values().stream().filter(player -> player.lane == own.lane).toList();
        if (lane.size() < LEAST_PLAYERS) {
            return null;
        }

        return new Peers(own.lane, lane.size(), standing(own, lane, Player::kills), standing(own, lane, Player::deaths),
                standing(own, lane, Player::assists), standing(own, lane, Player::kda));
    }

    private static Standing standing(Player own, List<Player> lane, ToDoubleFunction<Player> figure) {
        var values = lane.stream().mapToDouble(figure).sorted().toArray();
        var mine = figure.applyAsDouble(own);
        var middle = (values[(values.length - 1) / 2] + values[values.length / 2]) / 2;

        return new Standing((int) lane.stream().mapToDouble(figure).filter(value -> value < mine).count(),
                (int) lane.stream().mapToDouble(figure).filter(value -> value > mine).count(), middle);
    }

    /** The averages of one player: kills, deaths and assists per game, and the KDA over all of the games. */
    private record Player(
            UUID id,
            Lane lane,
            int games,
            double kills,
            double deaths,
            double assists,
            double kda
    ) {
        private static Player of(UUID id, List<LaneScore> scores) {
            // The lanes have an order of their own, so a player level in two always counts in the same one.
            var lane = scores.stream()
                    .max(Comparator.comparingInt(LaneScore::games).thenComparing(LaneScore::lane)).orElseThrow().lane();
            var games = scores.stream().mapToInt(LaneScore::games).sum();
            var kills = scores.stream().mapToInt(LaneScore::kills).sum();
            var deaths = scores.stream().mapToInt(LaneScore::deaths).sum();
            var assists = scores.stream().mapToInt(LaneScore::assists).sum();

            return new Player(id, lane, games, (double) kills / games, (double) deaths / games,
                    (double) assists / games, (double) (kills + assists) / Math.max(1, deaths));
        }
    }
}
