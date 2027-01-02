package com.wikiaov.community.tournament.internal.statistics.application;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.tournament.RecordedMatches.Player;
import com.wikiaov.community.tournament.RecordedMatches.Team;
import com.wikiaov.community.tournament.internal.statistics.persistence.PublishedMatchGames.MatchGame;
import com.wikiaov.community.tournament.internal.statistics.persistence.PublishedMatchGames.NamedPlayer;
import com.wikiaov.community.tournament.internal.statistics.persistence.PublishedMatchGames.NamedTeam;
import com.wikiaov.community.tournament.internal.statistics.persistence.PublishedMatchGames.Seat;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class RecordedMatchListTest {
    private static final UUID FLASH = UUID.randomUUID();
    private static final UUID ONE_STAR = UUID.randomUUID();
    private static final UUID PLAYER = UUID.randomUUID();

    @Test
    void aTeamWithoutRecordedPlayersIsStillTheOtherTeam() {
        var game = new MatchGame(UUID.randomUUID(), 1, Instant.parse("2024-03-30T10:00:00Z"), UUID.randomUUID(), "Cup",
                Map.of(), Map.of(FLASH, team("Team Flash", "FL"), ONE_STAR, team("One Star", "1S")),
                Map.of(PLAYER, new NamedPlayer("Elly", List.of())),
                List.of(new Seat(FLASH, PLAYER, null), new Seat(ONE_STAR, null, null)), List.of());

        var match = RecordedMatchList.match(List.of(game));

        assertThat(match.teams()).extracting(Team::name).containsExactly("Team Flash", "One Star");
        assertThat(match.players()).extracting(Player::id).containsExactly(PLAYER);
    }

    private static NamedTeam team(String name, String shortName) {
        return new NamedTeam(name, shortName, null, null, List.of());
    }
}
