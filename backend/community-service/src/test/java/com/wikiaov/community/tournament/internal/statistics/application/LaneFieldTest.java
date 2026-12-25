package com.wikiaov.community.tournament.internal.statistics.application;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.Lane;
import com.wikiaov.community.tournament.internal.statistics.application.PlayerStatisticsViews.Standing;
import com.wikiaov.community.tournament.internal.statistics.domain.LaneScore;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class LaneFieldTest {
    private static final UUID PLAYER = UUID.randomUUID();
    private static final int GAMES = 10;

    @Test
    void aPlayerIsCountedAgainstThoseOfTheirLane() {
        var scores = junglers(1, 2, 3, 4, 5, 6, 7, 8, 9);
        scores.add(new LaneScore(PLAYER, Lane.JUNGLE, GAMES, 75, 20, 45));
        scores.add(new LaneScore(UUID.randomUUID(), Lane.SUPPORT, GAMES, 5, 30, 120));

        var peers = LaneField.of(scores).peersOf(PLAYER);

        assertThat(peers.lane()).isEqualTo(Lane.JUNGLE);
        assertThat(peers.players()).isEqualTo(10);
        assertThat(peers.kills()).isEqualTo(new Standing(7, 2, 5.5));
        assertThat(peers.deaths()).isEqualTo(new Standing(9, 0, 1));
        assertThat(peers.kda()).isEqualTo(new Standing(5, 3, 5.5));
    }

    @Test
    void thePlayersWithTheSameNumberAreNeitherAboveNorBelow() {
        var scores = junglers(3, 3, 3, 3, 3, 3, 3, 3, 3);
        scores.add(new LaneScore(PLAYER, Lane.JUNGLE, GAMES, 30, GAMES, 0));

        assertThat(LaneField.of(scores).peersOf(PLAYER).kills()).isEqualTo(new Standing(0, 0, 3));
    }

    @Test
    void aPlayerOfTwoLanesBelongsToTheOnePlayedMostWithTheGamesOfBoth() {
        var scores = junglers(1, 2, 3, 4, 5, 6, 7, 8, 9);
        scores.add(new LaneScore(PLAYER, Lane.JUNGLE, 6, 60, 6, 0));
        scores.add(new LaneScore(PLAYER, Lane.MID, 4, 0, 4, 0));

        var peers = LaneField.of(scores).peersOf(PLAYER);

        assertThat(peers.lane()).isEqualTo(Lane.JUNGLE);
        assertThat(peers.kills()).isEqualTo(new Standing(5, 3, 5.5));
    }

    @Test
    void aPlayerWhoNeverDiedIsCountedAsIfTheyDiedOnce() {
        var scores = junglers(1, 2, 3, 4, 5, 6, 7, 8, 9);
        scores.add(new LaneScore(PLAYER, Lane.JUNGLE, GAMES, 5, 0, 3));

        assertThat(LaneField.of(scores).peersOf(PLAYER).kda()).isEqualTo(new Standing(7, 1, 5.5));
    }

    @Test
    void tooFewGamesOrTooFewPlayersTellNothing() {
        var scores = junglers(1, 2, 3, 4, 5, 6, 7, 8, 9);
        scores.add(new LaneScore(PLAYER, Lane.JUNGLE, LaneField.LEAST_GAMES - 1, 20, 4, 9));
        var alone = UUID.randomUUID();
        scores.add(new LaneScore(alone, Lane.SUPPORT, GAMES, 5, 30, 120));

        var field = LaneField.of(scores);

        assertThat(field.peersOf(PLAYER)).isNull();
        assertThat(field.peersOf(alone)).isNull();
        assertThat(field.peersOf(scores.getFirst().playerId())).isNull();
        assertThat(field.peersOf(UUID.randomUUID())).isNull();
    }

    /** Junglers who kill this often and die once a game, and assist nobody. */
    private static List<LaneScore> junglers(int... killsPerGame) {
        var scores = new ArrayList<LaneScore>();
        for (var kills : killsPerGame) {
            scores.add(new LaneScore(UUID.randomUUID(), Lane.JUNGLE, GAMES, kills * GAMES, GAMES, 0));
        }
        return scores;
    }
}
