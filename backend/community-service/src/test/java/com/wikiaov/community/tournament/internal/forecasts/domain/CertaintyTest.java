package com.wikiaov.community.tournament.internal.forecasts.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class CertaintyTest {
    @Test
    void aForecastIsAsSureAsTheTeamAheadIsLikelyToWin() {
        assertThat(Certainty.of(0.5)).isEqualTo(Certainty.EVEN);
        assertThat(Certainty.of(0.549)).isEqualTo(Certainty.EVEN);
        assertThat(Certainty.of(0.55)).isEqualTo(Certainty.SLIGHT);
        assertThat(Certainty.of(0.7)).isEqualTo(Certainty.CLEAR);
    }

    @Test
    void itDoesNotMatterWhichTeamIsAhead() {
        assertThat(Certainty.of(0.46)).isEqualTo(Certainty.EVEN);
        assertThat(Certainty.of(0.4)).isEqualTo(Certainty.SLIGHT);
        assertThat(Certainty.of(0.2)).isEqualTo(Certainty.CLEAR);
    }
}
