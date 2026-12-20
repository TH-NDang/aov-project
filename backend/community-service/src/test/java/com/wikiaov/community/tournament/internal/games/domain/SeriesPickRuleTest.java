package com.wikiaov.community.tournament.internal.games.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.DraftKind;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.DraftTurn;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Game;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.GameDraft;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.GameSide;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Lane;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Participant;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Selection;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Side;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.SourceCorrection;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.SourceFault;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class SeriesPickRuleTest {
    private static final UUID ALPHA = new UUID(0, 1);
    private static final UUID BETA = new UUID(0, 2);

    @Test
    void aTeamCannotPickAgainAHeroItPlayedEarlierInTheSeries() {
        var first = game(1, ALPHA, List.of("Florentino", "Nakroth"), BETA, List.of("Lauriel"));
        // Teams swap sides in game 2; the rule follows the team.
        var second = game(2, BETA, List.of("Florentino"), ALPHA, List.of("Murad", " NAKROTH"));

        assertThat(SeriesPickRule.violations(second, 5, List.of(first)))
                .containsExactly("sides[1].participants[1].hero.usedInSeries");
        assertThat(SeriesPickRule.violations(first, 5, List.of(second)))
                .as("editing an earlier game cannot create a repeat in a later one either")
                .containsExactly("sides[0].participants[1].hero.usedInSeries");
    }

    @Test
    void theLastGameOfABestOfSevenOpensEveryHeroAgain() {
        var first = game(1, ALPHA, List.of("Florentino"), BETA, List.of());
        var decider = game(7, ALPHA, List.of("Florentino"), BETA, List.of());

        assertThat(SeriesPickRule.violations(decider, 7, List.of(first))).isEmpty();
        assertThat(SeriesPickRule.violations(first, 7, List.of(decider))).isEmpty();
    }

    @Test
    void theLastGameOfABestOfThreeOrFiveKeepsEveryHeroLocked() {
        var first = game(1, ALPHA, List.of("Florentino"), BETA, List.of());
        var lastOfThree = game(3, ALPHA, List.of("Florentino"), BETA, List.of());
        var lastOfFive = game(5, ALPHA, List.of("Florentino"), BETA, List.of());

        assertThat(SeriesPickRule.violations(lastOfThree, 3, List.of(first)))
                .containsExactly("sides[0].participants[0].hero.usedInSeries");
        assertThat(SeriesPickRule.violations(lastOfFive, 5, List.of(first)))
                .containsExactly("sides[0].participants[0].hero.usedInSeries");
        assertThat(SeriesPickRule.violations(first, 5, List.of(lastOfFive)))
                .as("the last game of a best-of-five also holds back the games before it")
                .containsExactly("sides[0].participants[0].hero.usedInSeries");
    }

    @Test
    void draftPickTurnsAreCheckedLikeLineUps() {
        var first = game(1, ALPHA, List.of("Florentino"), BETA, List.of());
        var second = game(2, ALPHA, List.of(), BETA, List.of());
        var turns = List.of(new DraftTurn(1, DraftKind.BAN, Side.RED, new Selection(null, "Florentino"), null),
                new DraftTurn(2, DraftKind.PICK, Side.BLUE, new Selection(null, "Florentino"), null));
        var drafted = new Game(second.seriesId(), 2, "VN", "vi-VN", null, null, null, null, null, null, null, null,
                second.sides(), false, null, new GameDraft(null, null, turns));

        assertThat(SeriesPickRule.violations(drafted, 5, List.of(first)))
                .containsExactly("draft.turns[1].hero.usedInSeries");
    }

    @Test
    void aPickNobodyCouldVerifyHoldsNothingBack() {
        var first = game(1, ALPHA, List.of("Florentino", "Nakroth"), BETA, List.of());
        var second = game(2, ALPHA, List.of("Florentino", "Nakroth"), BETA, List.of());
        var doubted = doubted(second, ALPHA, "Florentino");

        assertThat(SeriesPickRule.violations(doubted, 5, List.of(first)))
                .as("only the hero in doubt is let through")
                .containsExactly("sides[0].participants[1].hero.usedInSeries");
        assertThat(SeriesPickRule.violations(first, 5, List.of(doubted)))
                .containsExactly("sides[0].participants[1].hero.usedInSeries");
    }

    @Test
    void theDoubtOfOneTeamDoesNotLetTheOtherPickAgain() {
        var first = game(1, ALPHA, List.of("Florentino"), BETA, List.of());
        var second = game(2, ALPHA, List.of("Florentino"), BETA, List.of());

        assertThat(SeriesPickRule.violations(doubted(second, BETA, "Florentino"), 5, List.of(first)))
                .containsExactly("sides[0].participants[0].hero.usedInSeries");
    }

    private static Game doubted(Game game, UUID team, String hero) {
        var point = new SourceCorrection("https://liquipedia.net/page", SourceFault.PICK, team,
                new Selection(null, hero), null, null, null, null, "Không còn video", true);

        return new Game(game.seriesId(), game.number(), "VN", "vi-VN", null, null, null, null, null, null, null, null,
                game.sides(), false, null, null, null, null, List.of(point));
    }

    private static Game game(int number, UUID blue, List<String> blueHeroes, UUID red, List<String> redHeroes) {
        return new Game(null, number, "VN", "vi-VN", null, null, null, null, null, null, null, null,
                List.of(side(Side.BLUE, blue, blueHeroes), side(Side.RED, red, redHeroes)), false);
    }

    private static GameSide side(Side side, UUID team, List<String> heroes) {
        var participants = new ArrayList<Participant>();
        for (int index = 0; index < 5; index++) {
            participants.add(new Participant(null, Lane.values()[index],
                    new Selection(null, index < heroes.size() ? heroes.get(index) : null), null, null, null, List.of(),
                    List.of(), null));
        }
        return new GameSide(side, team, List.of(), participants);
    }
}
