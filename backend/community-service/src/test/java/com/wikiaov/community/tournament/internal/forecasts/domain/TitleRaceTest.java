package com.wikiaov.community.tournament.internal.forecasts.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import com.wikiaov.community.tournament.CompetitiveRegion;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.CompetitionType;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Side;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.TournamentStatus;
import com.wikiaov.community.tournament.internal.forecasts.domain.ForecastCompetition.Origin;
import com.wikiaov.community.tournament.internal.forecasts.domain.ForecastGame.Lineup;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Match;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Slot;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionResults.Resolved;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

/** Four teams that met before stand in a bracket: Saigon beat Hanoi and Danang beat Hue, each by three games to none. */
class TitleRaceTest {
    private static final Instant START = Instant.parse("2026-01-01T10:00:00Z");
    private static final UUID SAIGON = UUID.randomUUID();
    private static final UUID HANOI = UUID.randomUUID();
    private static final UUID DANANG = UUID.randomUUID();
    private static final UUID HUE = UUID.randomUUID();
    private static final Slot OPEN = new Slot("TBD", null, null, null, null);

    private final UUID id = UUID.randomUUID();
    private final List<Match> matches = new ArrayList<>();
    private final List<Resolved> results = new ArrayList<>();
    private final List<ForecastGame> games = new ArrayList<>();
    private CompetitionType type = CompetitionType.LEAGUE;
    private TournamentStatus status = TournamentStatus.ONGOING;

    @BeforeEach
    void theGroupStage() {
        ended("group-1", Slot.team(SAIGON), SAIGON, Slot.team(HANOI), HANOI, 3, 0);
        ended("group-2", Slot.team(DANANG), DANANG, Slot.team(HUE), HUE, 3, 0);
    }

    @Test
    void everyTeamOfTheBracketHasItsShareAndTheBetterOnesTheLargest() {
        bracket();

        var titles = titles();

        assertThat(titles).extracting(TitleChance::teamId).containsExactlyInAnyOrder(SAIGON, HANOI, DANANG, HUE);
        assertThat(titles.subList(0, 2)).extracting(TitleChance::teamId).containsExactlyInAnyOrder(SAIGON, DANANG);
        assertThat(titles.stream().mapToDouble(TitleChance::title).sum()).isCloseTo(1, within(1e-9));
        assertThat(titles.stream().mapToDouble(TitleChance::finalist).sum()).isCloseTo(2, within(1e-9));
        assertThat(titles).allSatisfy(team -> assertThat(team.title()).isPositive().isLessThan(team.finalist()));
    }

    @Test
    void askedAgainItSaysTheSame() {
        bracket();

        assertThat(titles()).isEqualTo(titles());
    }

    @Test
    void aTeamThatLostIsOutAndTheOneThatWonIsInTheFinal() {
        ended("semifinal-1", Slot.team(SAIGON), SAIGON, Slot.team(HUE), HUE, 1, 3);
        open("semifinal-2", Slot.team(DANANG), DANANG, Slot.team(HANOI), HANOI);
        open("final", Slot.outcome("semifinal-1", true), HUE, Slot.outcome("semifinal-2", true), null);

        assertThat(byTeam()).doesNotContainKey(SAIGON).containsKeys(HUE, DANANG, HANOI);
        assertThat(byTeam().get(HUE).finalist()).isEqualTo(1);
    }

    @Test
    void gamesAlreadyWonInAMatchUnderWayCount() {
        bracket();
        double before = byTeam().get(HUE).finalist();

        won("semifinal-1", 1, HUE, SAIGON);
        won("semifinal-1", 2, HUE, SAIGON);

        assertThat(byTeam().get(HUE).finalist()).isGreaterThan(before + 0.3);
        assertThat(byTeam().get(SAIGON).finalist()).isPositive();
    }

    @Test
    void whoLosesInTheUpperBracketMayStillComeBack() {
        open("upper", Slot.team(SAIGON), SAIGON, Slot.team(DANANG), DANANG);
        open("lower", Slot.outcome("upper", false), null, Slot.team(HUE), HUE);
        open("final", Slot.outcome("upper", true), null, Slot.outcome("lower", true), null);

        // One of the two is always in the final, and often both.
        assertThat(byTeam().get(SAIGON).finalist() + byTeam().get(DANANG).finalist()).isBetween(1.5, 2.0);
        assertThat(byTeam().get(HUE).title()).isPositive();
    }

    @Test
    void nobodyIsNamedWhileAPlaceInTheBracketIsOpen() {
        open("semifinal-1", Slot.team(SAIGON), SAIGON, OPEN, null);
        open("semifinal-2", Slot.team(DANANG), DANANG, Slot.team(HANOI), HANOI);
        open("final", Slot.outcome("semifinal-1", true), null, Slot.outcome("semifinal-2", true), null);

        assertThat(titles()).isEmpty();
    }

    @Test
    void nobodyIsNamedBeforeThereIsABracket() {
        open("group-3", Slot.team(SAIGON), SAIGON, Slot.team(DANANG), DANANG);

        assertThat(titles()).isEmpty();
    }

    @Test
    void theRaceIsOverOnceTheFinalIsPlayed() {
        ended("semifinal-1", Slot.team(SAIGON), SAIGON, Slot.team(HUE), HUE, 3, 1);
        ended("semifinal-2", Slot.team(DANANG), DANANG, Slot.team(HANOI), HANOI, 3, 1);
        ended("final", Slot.outcome("semifinal-1", true), SAIGON, Slot.outcome("semifinal-2", true), DANANG, 3, 2);

        assertThat(titles()).isEmpty();
    }

    @ParameterizedTest
    @EnumSource(value = TournamentStatus.class, names = {"FINISHED", "CANCELLED"})
    void aCompetitionThatIsOverHasNoRace(TournamentStatus over) {
        bracket();
        status = over;

        assertThat(titles()).isEmpty();
    }

    @ParameterizedTest
    @EnumSource(value = CompetitionType.class, names = {"QUALIFIER", "SHOWMATCH", "SOLO"})
    void nobodyWinsATeamTitleElsewhere(CompetitionType other) {
        bracket();
        type = other;

        assertThat(titles()).isEmpty();
    }

    /** The match for the third place takes the losers, so it is not the one that names the champion. */
    private void bracket() {
        open("semifinal-1", Slot.team(SAIGON), SAIGON, Slot.team(HUE), HUE);
        open("semifinal-2", Slot.team(DANANG), DANANG, Slot.team(HANOI), HANOI);
        open("third", Slot.outcome("semifinal-1", false), null, Slot.outcome("semifinal-2", false), null);
        open("final", Slot.outcome("semifinal-1", true), null, Slot.outcome("semifinal-2", true), null);
    }

    private void open(String key, Slot a, @Nullable UUID teamA, Slot b, @Nullable UUID teamB) {
        add(key, a, teamA, b, teamB, null, null);
    }

    private void ended(String key, Slot a, UUID teamA, Slot b, UUID teamB, int scoreA, int scoreB) {
        add(key, a, teamA, b, teamB, scoreA, scoreB);
    }

    private void add(String key, Slot a, @Nullable UUID teamA, Slot b, @Nullable UUID teamB, @Nullable Integer scoreA,
            @Nullable Integer scoreB) {
        var series = UUID.randomUUID();
        matches.add(new Match(key, "MAIN", 1, null, 5, START.plus(matches.size(), ChronoUnit.DAYS), a, b, series,
                null));
        results.add(new Resolved(key, teamA, teamB, scoreA, scoreB, series, true));
    }

    private void won(String key, int number, UUID winner, UUID loser) {
        var series = matches.stream().filter(match -> match.key().equals(key)).findFirst().orElseThrow().seriesId();
        games.add(new ForecastGame(UUID.randomUUID(), series, number, Side.BLUE, Stream.of(winner, loser)
                .map(team -> new Lineup(team.equals(winner) ? Side.BLUE : Side.RED, team, List.of(), List.of(),
                        List.of()))
                .toList()));
    }

    private List<TitleChance> titles() {
        var teams = Stream.of(SAIGON, HANOI, DANANG, HUE)
                .collect(Collectors.toMap(team -> team, team -> new Origin(CompetitiveRegion.VN, null)));
        var competition = new ForecastCompetition(id, type, status, LocalDate.parse("2026-01-01"), teams, Map.of(),
                matches, results);

        return ForecastWalk.of(List.of(competition), games).titles().getOrDefault(id, List.of());
    }

    private Map<UUID, TitleChance> byTeam() {
        return titles().stream().collect(Collectors.toMap(TitleChance::teamId, team -> team));
    }
}
