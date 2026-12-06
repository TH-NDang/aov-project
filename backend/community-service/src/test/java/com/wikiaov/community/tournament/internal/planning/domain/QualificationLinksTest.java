package com.wikiaov.community.tournament.internal.planning.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Berth;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Entry;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.EntrySource;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.EntryStatus;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Stage;
import com.wikiaov.community.tournament.internal.planning.domain.QualificationLinks.Competition;
import com.wikiaov.community.tournament.internal.planning.domain.QualificationLinks.Seat;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class QualificationLinksTest {
    private static final UUID LEAGUE = UUID.randomUUID();
    private static final UUID OTHER_LEAGUE = UUID.randomUUID();

    private static Stage swiss() {
        return new Stage("SWISS", "Vòng Thụy Sĩ", "CUSTOM", 3, 1, 1, 0, 8, null, null, null, null, null, null, null);
    }

    private static CompetitionPlan plan(List<Entry> entrants, List<Berth> berths) {
        return new CompetitionPlan("", "", null, null, "", "", "https://example.com", "", null, entrants,
                List.of(swiss()), null, List.of(), null, null, null, null, berths);
    }

    private static Entry from(UUID league, int place, Integer placeTo) {
        return new Entry(UUID.randomUUID(), null, EntryStatus.QUALIFIED, "", null, null,
                new EntrySource(league, place, placeTo));
    }

    private static Competition competition(String name, LocalDate startsOn) {
        return new Competition(UUID.randomUUID(), name, startsOn, null, true, null);
    }

    @Test
    void theSourcesAreTheCompetitionsBerthsAndEntrantsNameEachOnce() {
        var plan = plan(List.of(from(OTHER_LEAGUE, 1, null), from(LEAGUE, 2, null)),
                List.of(new Berth(LEAGUE, 1, 4, null, null)));

        assertThat(QualificationLinks.sourceIds(plan)).containsExactly(LEAGUE, OTHER_LEAGUE);
    }

    @Test
    void aLaterCompetitionTakesItsBerthsAndTheTeamsThatCameFromThePlacesOfThisOne() {
        var second = from(LEAGUE, 2, null);
        var first = from(LEAGUE, 1, null);
        var elsewhere = from(OTHER_LEAGUE, 1, null);
        var withdrawn = new Entry(UUID.randomUUID(), null, EntryStatus.WITHDRAWN, "", null, null,
                new EntrySource(LEAGUE, 3, null));
        var plan = plan(List.of(second, first, elsewhere, withdrawn),
                List.of(new Berth(LEAGUE, 5, 6, null, "Wildcard"), new Berth(LEAGUE, 1, 4, "SWISS", null),
                        new Berth(OTHER_LEAGUE, 1, 4, "SWISS", null)));
        var target = competition("AIC 2026", LocalDate.of(2026, 12, 3));

        var onward = QualificationLinks.onward(LEAGUE, target, plan);

        assertThat(onward).isNotNull();
        assertThat(onward.competition()).isEqualTo(target);
        assertThat(onward.berths()).extracting(Berth::place).containsExactly(1, 5);
        assertThat(onward.stages()).isEqualTo(Map.of("SWISS", "Vòng Thụy Sĩ"));
        assertThat(onward.teams()).containsExactly(new Seat(first.teamId(), 1, null),
                new Seat(second.teamId(), 2, null));
    }

    @Test
    void aCompetitionThatTakesNothingFromThisOneIsLeftOut() {
        var plan = plan(List.of(from(OTHER_LEAGUE, 1, null)), List.of(new Berth(OTHER_LEAGUE, 1, 4, null, null)));

        assertThat(QualificationLinks.onward(LEAGUE, competition("APL 2026", LocalDate.of(2026, 6, 20)), plan))
                .isNull();
    }

    @Test
    void competitionsThatTakeTeamsOnComeEarliestFirstAndUndatedLast() {
        var plan = plan(List.of(from(LEAGUE, 1, null)), List.of());
        var world = QualificationLinks.onward(LEAGUE, competition("World Cup", LocalDate.of(2026, 7, 10)), plan);
        var wildcard = QualificationLinks.onward(LEAGUE, competition("Wildcard", LocalDate.of(2026, 5, 30)), plan);
        var undated = QualificationLinks.onward(LEAGUE, competition("Later", null), plan);

        assertThat(QualificationLinks.ordered(List.of(undated, world, wildcard)))
                .extracting(value -> value.competition().name()).containsExactly("Wildcard", "World Cup", "Later");
    }
}
