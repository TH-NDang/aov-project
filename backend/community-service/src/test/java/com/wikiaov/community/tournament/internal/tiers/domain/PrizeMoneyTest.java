package com.wikiaov.community.tournament.internal.tiers.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.Series;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Prize;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.PrizeShare;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Stage;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionResults.Resolved;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class PrizeMoneyTest {
    private static final LocalDate DAY = LocalDate.of(2018, 3, 1);
    private static final Map<LocalDate, Map<String, BigDecimal>> RATES = Map.of(DAY,
            Map.of("VND", BigDecimal.valueOf(22_750), "TWD", BigDecimal.valueOf(30)));

    @Test
    void theAmountWrittenInDollarsComesBeforeTheOthers() {
        assertThat(usd(event("115,084.3 USD · 3,450,000 twd", "TWD"))).isEqualByComparingTo("115084.3");
        assertThat(usd(event("3,450,000 twd · 115,084.3 USD", "TWD"))).isEqualByComparingTo("115084.3");
        assertThat(PrizeMoney.rateDays(List.of(event("115,084.3 USD · 3,450,000 twd", "TWD")))).isEmpty();
    }

    @Test
    void anotherCurrencyTakesTheRateOfTheFirstDay() {
        var event = event("455.000.000 vnd", "VND");

        assertThat(PrizeMoney.rateDays(List.of(event))).containsExactly(DAY);
        assertThat(usd(event)).isEqualByComparingTo("20000");
        assertThat(usd(event("455000000", "VND"))).isEqualByComparingTo("20000");
        assertThat(PrizeMoney.usd(event, Map.of())).isNull();
    }

    @Test
    void whatDoesNotReadAsAnAmountSaysNothing() {
        assertThat(usd(event("", "VND"))).isNull();
        assertThat(usd(event("to be announced", "VND"))).isNull();
        assertThat(usd(event("1,2,3 vnd", "VND"))).isNull();
        assertThat(usd(event("1.500 USD", "VND"))).isEqualByComparingTo("1500");
        assertThat(usd(event("25.127,37 USD", "VND"))).isEqualByComparingTo("25127.37");
    }

    @Test
    void aPlanWithoutAPoolAddsUpItsLines() {
        var lines = List.of(new Prize("1", null, 100, null), new Prize("5-6", null, 10, null),
                new Prize(null, "MVP", 5, null), new Prize(null, "Best lineup", 1, PrizeShare.ROLE),
                new Prize(null, null, 3, null, "GROUP", null, "2-1"),
                new Prize(null, null, 1000, null, "GROUP", 2, "2-1"));

        assertThat(usd(event("", "USD", lines))).isEqualByComparingTo("133");
        assertThat(usd(event("50 USD", "USD", lines))).isEqualByComparingTo("50");
    }

    private static BigDecimal usd(RatedEvent event) {
        return PrizeMoney.usd(event, RATES);
    }

    private static RatedEvent event(String pool, String currency) {
        return event(pool, currency, List.of());
    }

    /** One match of the group ended 2-1, so one team was paid for that score. */
    private static RatedEvent event(String pool, String currency, List<Prize> lines) {
        var match = UUID.randomUUID();
        var one = UUID.randomUUID();
        var other = UUID.randomUUID();

        return new RatedEvent(UUID.randomUUID(), null, null, null, null, 2018, DAY, null, List.of(),
                List.of(new Stage("GROUP", "Group", "ROUND_ROBIN", 3, 1, 1, 0, 1, null, null, null, null, null, null,
                        null)),
                pool, currency, lines, Map.of(), List.of(new Resolved("1", one, other, 1, 2, match, true)),
                Map.of(match, new Series("match", null, "Match", "GROUP", one, other, 3, null, null, null)));
    }
}
