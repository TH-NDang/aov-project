package com.wikiaov.community.tournament.internal.broadcasts.domain;

import static com.wikiaov.community.tournament.internal.broadcasts.domain.TeamNamesTest.ANK;
import static com.wikiaov.community.tournament.internal.broadcasts.domain.TeamNamesTest.BME;
import static com.wikiaov.community.tournament.internal.broadcasts.domain.TeamNamesTest.BMG;
import static com.wikiaov.community.tournament.internal.broadcasts.domain.TeamNamesTest.BRU;
import static com.wikiaov.community.tournament.internal.broadcasts.domain.TeamNamesTest.DCG;
import static com.wikiaov.community.tournament.internal.broadcasts.domain.TeamNamesTest.FPL;
import static com.wikiaov.community.tournament.internal.broadcasts.domain.TeamNamesTest.ONE;
import static com.wikiaov.community.tournament.internal.broadcasts.domain.TeamNamesTest.SGP;
import static com.wikiaov.community.tournament.internal.broadcasts.domain.TeamNamesTest.SLX;
import static com.wikiaov.community.tournament.internal.broadcasts.domain.TeamNamesTest.TEN;
import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastPlanner.Fixture;
import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastPlanner.Kind;
import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastPlanner.Placement;
import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastPlanner.Reason;
import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastPlanner.Sighting;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Match;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Slot;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Stage;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionResults;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class BroadcastPlannerTest {
    static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");
    static final LocalDate DAY_ONE = LocalDate.of(2026, 12, 3);
    static final Slot TBD = new Slot("TBD", null, null, null, null);

    @Test
    void aDayStreamFillsTheOpenSwissMatchesOfItsDayWithTeamsAndHours() {
        var plan = aic();
        var stream = new Sighting("FUzu1kNldrA", "UCvn", "Liên Quân Mobile eSports-Garena", true, Kind.DAY, DAY_ONE,
                Instant.parse("2026-12-03T05:28:04Z"), "SWISS", List.of(
                        new Fixture(BME, BMG, at(DAY_ONE, 13)), new Fixture(ANK, SLX, at(DAY_ONE, 15)),
                        new Fixture(DCG, ONE, at(DAY_ONE, 17)), new Fixture(BRU, SGP, at(DAY_ONE, 19))));

        var result = BroadcastPlanner.place(plan, CompetitionResults.resolve(plan, Map.of()), VN, List.of(stream));

        assertThat(result.notes()).isEmpty();
        assertThat(result.placements()).extracting(Placement::matchKey)
                .containsExactly("sw-r1-m1", "sw-r1-m2", "sw-r1-m3", "sw-r1-m4");
        var first = result.plan().matches().getFirst();
        assertThat(first.a().teamId()).isEqualTo(BME);
        assertThat(first.b().teamId()).isEqualTo(BMG);
        assertThat(first.scheduledAt()).isEqualTo(Instant.parse("2026-12-03T06:00:00Z"));
        var placed = result.placements().getFirst();
        assertThat(placed.filled()).isTrue();
        assertThat(placed.timed()).isTrue();
        assertThat(placed.main().url()).isEqualTo("https://www.youtube.com/watch?v=FUzu1kNldrA&t=1916s");
        assertThat(result.plan().matches().get(4).a().type()).isEqualTo("TBD");
    }

    @Test
    void theNextDayGoesToTheOpenMatchesLabelledWithIt() {
        var plan = aic();
        var stream = new Sighting("live04", "UCvn", "VN", true, Kind.DAY, DAY_ONE.plusDays(1), null, null,
                List.of(new Fixture(FPL, TEN, null)));

        var result = BroadcastPlanner.place(plan, CompetitionResults.resolve(plan, Map.of()), VN, List.of(stream));

        assertThat(result.placements()).extracting(Placement::matchKey).containsExactly("sw-r1-m5");
        assertThat(result.placements().getFirst().timed()).isFalse();
        assertThat(result.placements().getFirst().main().url()).isEqualTo("https://www.youtube.com/watch?v=live04");
    }

    @Test
    void aSecondRoundPairingFindsTheRoundAndDayOfItsLabel() {
        var plan = placed(aic(), 0, BME, BMG, DAY_ONE);
        plan = placed(plan, 1, ANK, SLX, DAY_ONE);
        var stream = new Sighting("day06", "UCvn", "VN", true, Kind.DAY, DAY_ONE.plusDays(3), null, null,
                List.of(new Fixture(BMG, SLX, null)));

        var result = BroadcastPlanner.place(plan, CompetitionResults.resolve(plan, Map.of()), VN, List.of(stream));

        assertThat(result.placements()).extracting(Placement::matchKey).containsExactly("sw-r2-m5");
    }

    @Test
    void aMatchThatHoldsThePairingKeepsItAndGetsTheMatchVideo() {
        var plan = placed(aic(), 3, BRU, SGP, DAY_ONE);
        var stream = new Sighting("FUzu1kNldrA", "UCvn", "VN", true, Kind.DAY, DAY_ONE,
                Instant.parse("2026-12-03T05:28:04Z"), null, List.of(new Fixture(BRU, SGP, at(DAY_ONE, 19))));
        var vod = new Sighting("SCVSZ9Pwe4w", "UCvn", "VN", true, Kind.MATCH, DAY_ONE, null, null,
                List.of(new Fixture(BRU, SGP, null)));

        var result = BroadcastPlanner.place(plan, CompetitionResults.resolve(plan, Map.of()), VN,
                List.of(stream, vod));

        var placement = result.placements().getFirst();
        assertThat(placement.matchKey()).isEqualTo("sw-r1-m4");
        assertThat(placement.filled()).isFalse();
        assertThat(placement.main().url()).isEqualTo("https://www.youtube.com/watch?v=SCVSZ9Pwe4w");
        assertThat(placement.dayStreams()).containsExactly("FUzu1kNldrA");
    }

    @Test
    void aMatchFedByAnUnscoredMatchWaits() {
        var plan = aic();
        var playoffDay = LocalDate.of(2026, 12, 17);
        var stream = new Sighting("po", "UCvn", "VN", true, Kind.DAY, playoffDay, null, "PLAYOFFS", List.of(
                new Fixture(BME, BMG, null), new Fixture(ANK, SLX, null), new Fixture(DCG, ONE, null)));

        var result = BroadcastPlanner.place(plan, CompetitionResults.resolve(plan, Map.of()), VN, List.of(stream));

        assertThat(result.placements()).extracting(Placement::matchKey).containsExactly("po-uqf1", "po-uqf2");
        assertThat(result.notes()).singleElement().satisfies(note -> {
            assertThat(note.reason()).isEqualTo(Reason.WAITS_FOR_RESULT);
            assertThat(note.first()).isEqualTo(DCG);
        });
    }

    /** Sixteen open Swiss matches over four days and the start of a playoff bracket, as imported from Liquipedia. */
    static CompetitionPlan aic() {
        var matches = new ArrayList<Match>();
        for (int i = 1; i <= 8; i++) {
            matches.add(open("sw-r1-m" + i, "SWISS", 1, "Lượt 1 · 0-0 · " + (i <= 4 ? "3/12" : "4/12")));
        }
        for (int i = 1; i <= 8; i++) {
            matches.add(open("sw-r2-m" + i, "SWISS", 2, "Lượt 2 · " + (i <= 4 ? "1-0 · 5/12" : "0-1 · 6/12")));
        }
        matches.add(open("po-uqf1", "PLAYOFFS", 1, "Tứ kết nhánh thắng 1 · 17/12"));
        matches.add(open("po-uqf2", "PLAYOFFS", 1, "Tứ kết nhánh thắng 2 · 17/12"));
        matches.add(new Match("po-lr1-1", "PLAYOFFS", 1, "Nhánh thua vòng 1 · trận 1 · 17/12", 5, null,
                Slot.outcome("po-uqf1", false), Slot.outcome("po-uqf2", false), null, null));
        var entrants = List.of(BME, BMG, SLX, ANK, DCG, ONE, BRU, SGP, FPL, TEN).stream()
                .map(id -> new CompetitionPlan.Entry(id, null, null, null)).toList();
        return new CompetitionPlan("AIC", "VN", null, "Asia/Ho_Chi_Minh", "", "", "https://liquipedia.net/x", "",
                List.of(), entrants, List.of(stage("SWISS", "Vòng Swiss"), stage("PLAYOFFS", "Playoffs")), Map.of(),
                matches, null, null);
    }

    static CompetitionPlan placed(CompetitionPlan plan, int index, UUID a, UUID b, LocalDate day) {
        var matches = new ArrayList<>(plan.matches());
        var match = matches.get(index);
        matches.set(index, new Match(match.key(), match.stageCode(), match.round(), match.label(), match.bestOf(),
                at(day, 13 + index), Slot.team(a), Slot.team(b), null, null));
        return plan.schedule(matches);
    }

    static Instant at(LocalDate day, int hour) {
        return day.atTime(hour, 0).atZone(VN).toInstant();
    }

    private static Match open(String key, String stage, int round, String label) {
        return new Match(key, stage, round, label, 3, null, TBD, TBD, null, null);
    }

    private static Stage stage(String code, String name) {
        return new Stage(code, name, "CUSTOM", 3, 1, 1, 0, 8, List.of(), "https://liquipedia.net/x", null, null,
                null, List.of(), List.of());
    }

    static UUID any() {
        return UUID.randomUUID();
    }
}
