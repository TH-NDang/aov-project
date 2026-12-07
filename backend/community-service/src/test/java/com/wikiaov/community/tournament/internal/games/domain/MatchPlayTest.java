package com.wikiaov.community.tournament.internal.games.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.Series;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.SeriesResult;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class MatchPlayTest {
    private static final Instant START = Instant.parse("2026-12-07T10:00:00Z");

    @Test
    void aMatchIsPlayedFromAnHourBeforeItsStartToTwelveHoursAfterIt() {
        var match = match(5, START, null);

        assertThat(MatchPlay.inPlay(match, START.minus(Duration.ofHours(1)))).isTrue();
        assertThat(MatchPlay.inPlay(match, START.minus(Duration.ofMinutes(61)))).isFalse();
        assertThat(MatchPlay.inPlay(match, START.plus(Duration.ofHours(12)))).isTrue();
        assertThat(MatchPlay.inPlay(match, START.plus(Duration.ofHours(12)).plusSeconds(1))).isFalse();
        assertThat(MatchPlay.inPlay(match(5, null, null), START)).isFalse();
        assertThat(MatchPlay.inPlay(null, START)).isFalse();
    }

    @Test
    void aScoreThatDecidesTheBestOfEndsThePlayAndAPartialOneDoesNot() {
        assertThat(MatchPlay.inPlay(match(5, START, score(1, 0)), START)).isTrue();
        assertThat(MatchPlay.inPlay(match(5, START, score(3, 1)), START)).isFalse();
        assertThat(MatchPlay.inPlay(match(2, START, score(1, 0)), START)).isTrue();
        assertThat(MatchPlay.inPlay(match(2, START, score(1, 1)), START)).isFalse();
        assertThat(MatchPlay.inPlay(match(3, START, new SeriesResult(2, null, null, null, null)), START)).isTrue();
    }

    @Test
    void anOddBestOfEndsAtAMajorityAndAnEvenOneIsPlayedOut() {
        assertThat(MatchPlay.settles(1, 1, 0)).isTrue();
        assertThat(MatchPlay.settles(3, 1, 1)).isFalse();
        assertThat(MatchPlay.settles(3, 0, 2)).isTrue();
        assertThat(MatchPlay.settles(7, 3, 3)).isFalse();
        assertThat(MatchPlay.settles(7, 4, 2)).isTrue();
        assertThat(MatchPlay.settles(2, 2, 0)).isTrue();
        assertThat(MatchPlay.settles(null, 0, 0)).isFalse();
    }

    private static Series match(int bestOf, Instant scheduledAt, SeriesResult result) {
        return new Series("match", UUID.randomUUID(), "Match", "Group", UUID.randomUUID(), UUID.randomUUID(), bestOf,
                scheduledAt, null, null, result);
    }

    private static SeriesResult score(int a, int b) {
        return new SeriesResult(a, b, null, null, null);
    }
}
