package com.wikiaov.community.tournament.internal.statistics.application;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.Lane;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.PlayerStats;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Selection;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Side;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.SideStats;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.SourceCorrection;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.SourceFault;
import com.wikiaov.community.tournament.internal.statistics.application.PlayerStatisticsViews.CompetitionNumbers;
import com.wikiaov.community.tournament.internal.statistics.application.PlayerStatisticsViews.HeroNumbers;
import com.wikiaov.community.tournament.internal.statistics.application.PlayerStatisticsViews.Numbers;
import com.wikiaov.community.tournament.internal.statistics.domain.PublishedLineup;
import com.wikiaov.community.tournament.internal.statistics.domain.PublishedLineup.LineupSide;
import com.wikiaov.community.tournament.internal.statistics.domain.PublishedLineup.Seat;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;

class PlayerTallyTest {
    private static final UUID PLAYER = UUID.randomUUID();
    private static final UUID OTHER = UUID.randomUUID();
    private static final UUID SPRING = UUID.randomUUID();
    private static final UUID WINTER = UUID.randomUUID();

    @Test
    void theNumbersReadAddUpOnlyWhereTheyWereRead() {
        var games = List.of(game(WINTER, Side.BLUE, "Airi", Side.BLUE, new PlayerStats(7, 1, 4, null, 43300, 20000)),
                game(WINTER, Side.RED, "Airi", Side.BLUE, new PlayerStats(2, 3, null, null, 21000, null)),
                game(WINTER, Side.BLUE, "Airi", null, null));

        var total = PlayerTally.of(PLAYER, games).total();

        assertThat(total).isEqualTo(new Numbers(3, 1, 1, 7, 1, 4, 2, 64300, 1, 20000));
    }

    @Test
    void heroesComeMostPlayedFirstAndCompetitionsPlayedInLastFirst() {
        var games = List.of(game(WINTER, Side.BLUE, "Veera", Side.RED, null),
                game(SPRING, Side.BLUE, "Airi", Side.BLUE, null), game(SPRING, Side.BLUE, "Airi", Side.BLUE, null));

        var statistics = PlayerTally.of(PLAYER, games);

        assertThat(statistics.heroes()).extracting(HeroNumbers::name).containsExactly("Airi", "Veera");
        assertThat(statistics.heroes().getFirst().numbers().wins()).isEqualTo(2);
        assertThat(statistics.competitions()).extracting(CompetitionNumbers::id).containsExactly(WINTER, SPRING);
        assertThat(statistics.competitions().getFirst().name()).isEqualTo("Competition " + WINTER);
    }

    @Test
    void competitionsComeByTheirLastMatchNotByWhenTheirGamesWerePublished() {
        var games = List.of(game(SPRING, Side.BLUE, "Airi", null, null), game(WINTER, Side.BLUE, "Airi", null, null));

        var competitions = PlayerTally.of(PLAYER, games).competitions();

        assertThat(competitions).extracting(CompetitionNumbers::id).containsExactly(WINTER, SPRING);
    }

    @Test
    void aGameThePlayerDoesNotSitInIsPassedOver() {
        var seat = new Seat(new Selection(null, "Airi"), Lane.MID, OTHER, null, List.of(), null, List.of());
        var game = new PublishedLineup(UUID.randomUUID(), Instant.EPOCH, null, WINTER, "Winter", UUID.randomUUID(), 1,
                Side.BLUE, 900, null, List.of(new LineupSide(Side.BLUE, null, List.of(), List.of(seat))), List.of(),
                null, null, null);

        assertThat(PlayerTally.of(PLAYER, List.of(game)).total().games()).isZero();
    }

    @Test
    void aPickNobodyCouldVerifyKeepsTheNumbersOfItsPlayerAndTeam() {
        var team = UUID.randomUUID();
        var airi = new Selection(null, "Airi");
        var seat = new Seat(airi, Lane.MID, PLAYER, null, List.of(), null, List.of(),
                new PlayerStats(7, 1, 4, null, 43300, 20000));
        var teamStats = new SideStats(15, 6, 30, 47942, 9, 2, 1, null);
        var unverified = new SourceCorrection("https://liquipedia.net/page", SourceFault.PICK, team, airi, null, null,
                null, null, null, true);
        var game = new PublishedLineup(UUID.randomUUID(), Instant.EPOCH, null, WINTER, "Winter", UUID.randomUUID(), 1,
                Side.BLUE, 900, null, List.of(new LineupSide(Side.BLUE, team, List.of(), List.of(seat), teamStats)),
                List.of(), null, null, List.of(unverified));

        var statistics = PlayerTally.of(PLAYER, List.of(game));

        assertThat(statistics.total()).isEqualTo(new Numbers(1, 1, 1, 7, 1, 4, 1, 43300, 1, 20000));
        assertThat(statistics.heroes()).isEmpty();
        assertThat(game.sides().getFirst().stats()).isEqualTo(teamStats);
    }

    /** Winter was played after spring. */
    private static Instant playedAt(UUID competition) {
        return Instant.parse(competition.equals(WINTER) ? "2026-11-01T12:00:00Z" : "2026-04-01T12:00:00Z");
    }

    private static PublishedLineup game(UUID competition, Side side, String hero, @Nullable Side winner,
            @Nullable PlayerStats stats) {
        var seat = new Seat(new Selection(null, hero), Lane.MID, PLAYER, null, List.of(), null, List.of(), stats);

        return new PublishedLineup(UUID.randomUUID(), Instant.EPOCH, playedAt(competition), competition,
                "Competition " + competition,
                UUID.randomUUID(), 1, winner, 900, null, List.of(new LineupSide(side, null, List.of(), List.of(seat))),
                List.of(), null, null, null);
    }
}
