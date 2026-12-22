package com.wikiaov.hero.internal.ranking.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class RankingMetricTest {

    @Test
    void aPercentageAboveOneHundredIsRefused() {
        assertThat(RankingMetric.WIN_RATE.problem(new BigDecimal("100.01"), null, false)).isPresent();
        assertThat(RankingMetric.WIN_RATE.problem(new BigDecimal("100"), null, false)).isEmpty();
    }

    @Test
    void aNumberKeepsAtMostTwoDecimals() {
        assertThat(RankingMetric.KILLS.problem(new BigDecimal("7.125"), null, false)).isPresent();
        assertThat(RankingMetric.KILLS.problem(new BigDecimal("7.10"), null, false)).isEmpty();
    }

    @Test
    void aTierIsT0ToT9() {
        assertThat(RankingMetric.TIER.problem(null, "T10", false)).isPresent();
        assertThat(RankingMetric.TIER.problem(null, "T1", false)).isEmpty();
    }

    @Test
    void aMetricTakesOnlyTheFieldOfItsKind() {
        assertThat(RankingMetric.TIER.problem(BigDecimal.ONE, null, false)).isPresent();
        assertThat(RankingMetric.WIN_RATE.problem(null, "T1", false)).isPresent();
    }

    @Test
    void aMetricWithoutAValueMustWaitForReview() {
        assertThat(RankingMetric.GOLD.problem(null, null, false)).isPresent();
        assertThat(RankingMetric.GOLD.problem(null, null, true)).isEmpty();
    }

    @Test
    void parsingKnowsOnlyTheExactNames() {
        assertThat(RankingMetric.parse("WIN_RATE")).contains(RankingMetric.WIN_RATE);
        assertThat(RankingMetric.parse("win_rate")).isEmpty();
    }
}
