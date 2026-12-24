package com.wikiaov.community.tournament.internal.forecasts.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import com.wikiaov.community.tournament.internal.forecasts.domain.Outlook.ScoreChance;
import org.assertj.core.data.Offset;
import org.junit.jupiter.api.Test;

class OutlookTest {
    private static final Offset<Double> EXACT = within(1e-9);
    private static final Outlook LEVEL = Outlook.of(0, 0.4);
    private static final Outlook AHEAD = Outlook.of(0.8, 0.4);

    @Test
    void twoEqualSidesHaveTheSameChance() {
        assertThat(LEVEL.game(0)).isEqualTo(0.5, EXACT);
        assertThat(LEVEL.match(5, 0, 0, 0)).isEqualTo(0.5, EXACT);
    }

    @Test
    void aLongerMatchFavoursTheStrongerSideMore() {
        assertThat(AHEAD.match(1, 0, 0, 0)).isEqualTo(AHEAD.game(0), EXACT);
        assertThat(AHEAD.match(3, 0, 0, 0)).isGreaterThan(AHEAD.game(0));
        assertThat(AHEAD.match(7, 0, 0, 0)).isGreaterThan(AHEAD.match(3, 0, 0, 0));
    }

    @Test
    void theLessIsKnownTheCloserTheChanceIsToEven() {
        assertThat(Outlook.of(0.8, 2).match(5, 0, 0, 0)).isBetween(0.5, AHEAD.match(5, 0, 0, 0));
    }

    @Test
    void theScoresCoverEveryEndFromTheClearestWinToTheClearestLoss() {
        var scores = AHEAD.scores(5, 0, 0, 0);

        assertThat(scores).extracting(score -> score.a() + "-" + score.b())
                .containsExactly("3-0", "3-1", "3-2", "2-3", "1-3", "0-3");
        assertThat(scores.stream().mapToDouble(ScoreChance::chance).sum()).isEqualTo(1, EXACT);
    }

    @Test
    void onlyScoresThatCanStillHappenAreLeft() {
        assertThat(AHEAD.scores(5, 1, 2, 0)).extracting(score -> score.a() + "-" + score.b())
                .containsExactly("3-2", "2-3", "1-3");
    }

    @Test
    void theWinnerOfAGameIsLikelierToWinTheNext() {
        assertThat(LEVEL.after(true).game(0)).isGreaterThan(0.5);
        assertThat(LEVEL.after(false).game(0)).isLessThan(0.5);
    }

    @Test
    void followingAMatchGameByGameAgreesWithTheChanceBeforeIt() {
        double chance = AHEAD.game(0);
        double followed = chance * AHEAD.after(true).match(3, 1, 0, 0)
                + (1 - chance) * AHEAD.after(false).match(3, 0, 1, 0);

        assertThat(followed).isEqualTo(AHEAD.match(3, 0, 0, 0), EXACT);
    }

    @Test
    void aDraftCountsForTheNextGameOnly() {
        assertThat(LEVEL.game(0.3)).isGreaterThan(0.5);
        assertThat(LEVEL.match(1, 0, 0, 0.3)).isEqualTo(LEVEL.game(0.3), EXACT);
        assertThat(LEVEL.match(7, 0, 0, 0.3)).isBetween(0.5, LEVEL.game(0.3));
    }
}
