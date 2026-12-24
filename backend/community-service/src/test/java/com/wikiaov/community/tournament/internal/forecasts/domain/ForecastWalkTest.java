package com.wikiaov.community.tournament.internal.forecasts.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.tournament.CompetitiveRegion;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.CompetitionType;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Selection;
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
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.IntStream;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

class ForecastWalkTest {
    private static final Instant START = Instant.parse("2026-01-01T10:00:00Z");
    private static final UUID SAIGON = UUID.randomUUID();
    private static final UUID HANOI = UUID.randomUUID();
    private static final UUID DANANG = UUID.randomUUID();
    private static final UUID BANGKOK = UUID.randomUUID();
    private static final UUID PHUKET = UUID.randomUUID();
    private static final Map<UUID, Origin> TEAMS = Map.of(SAIGON, new Origin(null, "VN"), HANOI,
            new Origin(null, "VN"), DANANG, new Origin(CompetitiveRegion.VN, null), BANGKOK, new Origin(null, "TH"),
            PHUKET, new Origin(null, "TH"));
    private static final List<UUID> HEROES = some(10);
    private static final List<UUID> VETERANS = some(5);
    private static final List<UUID> NEWCOMERS = some(5);

    private final Schedule schedule = new Schedule(CompetitionType.LEAGUE);

    @Test
    void theTeamThatWonBeforeIsAhead() {
        schedule.match("first", SAIGON, HANOI).endsWith(3, 0);
        schedule.match("second", HANOI, SAIGON);

        var forecast = only(schedule.forecasts());

        assertThat(forecast.key()).isEqualTo("second");
        assertThat(forecast.favouriteId()).isEqualTo(SAIGON);
        assertThat(forecast.winnerId()).isNull();
        assertThat(forecast.gamesA()).isEqualTo(3);
    }

    @Test
    void aMatchIsForecastFromThoseBeforeItAlone() {
        schedule.match("first", SAIGON, HANOI).endsWith(3, 0);
        schedule.match("second", SAIGON, HANOI);
        var before = only(schedule.forecasts()).lead();

        schedule.match("second").endsWith(0, 3);
        schedule.match("third", SAIGON, HANOI).endsWith(0, 3);

        var forecasts = schedule.forecasts();
        assertThat(forecasts).extracting(Forecast::key).containsExactly("second", "third");
        assertThat(forecasts.getFirst().lead()).isEqualTo(before);
        assertThat(forecasts.getFirst().right()).isFalse();
        assertThat(forecasts.getLast().lead().total()).isLessThan(before.total());
    }

    @Test
    void matchesAreTakenInTheOrderTheyWerePlayedNotInThatOfThePlan() {
        schedule.match("later", SAIGON, HANOI, START.plus(9, ChronoUnit.DAYS));
        schedule.match("earlier", SAIGON, HANOI, START).endsWith(0, 3);

        assertThat(only(schedule.forecasts()).favouriteId()).isEqualTo(HANOI);
    }

    @Test
    void aMatchWithoutAnHourComesAfterTheOneBeforeIt() {
        schedule.match("first", SAIGON, HANOI).endsWith(3, 0);
        schedule.match("open", SAIGON, HANOI, null);

        assertThat(only(schedule.forecasts()).key()).isEqualTo("open");
    }

    @Test
    void nothingIsSaidAboutANewTeamOrAMatchThatMayEndLevel() {
        schedule.match("first", SAIGON, HANOI).endsWith(3, 0);
        schedule.match("new", SAIGON, DANANG);
        schedule.match("level", SAIGON, HANOI).bestOf(2);

        assertThat(schedule.forecasts()).isEmpty();
    }

    @Test
    void whatATeamDoesAbroadTellsOfItsWholeRegion() {
        schedule.match("home", SAIGON, HANOI).endsWith(3, 2);
        schedule.match("away", BANGKOK, PHUKET).endsWith(3, 2);
        for (int meeting = 0; meeting < 4; meeting++) {
            schedule.match("abroad" + meeting, SAIGON, BANGKOK).endsWith(3, 0);
        }
        schedule.match("others", HANOI, PHUKET);

        assertThat(schedule.forecasts().getLast().favouriteId()).isEqualTo(HANOI);
    }

    @Test
    void theHeroesOfTheWinnersCountOnceTheDraftIsDone() {
        var strong = HEROES.subList(0, 5);
        var weak = HEROES.subList(5, 10);
        var first = schedule.match("first", SAIGON, HANOI);
        for (int number = 1; number <= 3; number++) {
            first.game(number, number % 2 == 1 ? strong : weak, number % 2 == 1 ? weak : strong,
                    number % 2 == 1 ? SAIGON : HANOI);
        }
        var second = schedule.match("second", SAIGON, HANOI);
        second.game(1, strong, weak, null);
        second.game(2, strong.subList(0, 4), weak, null);

        var played = only(schedule.forecasts()).played();

        assertThat(played.getFirst().drafted()).isTrue();
        assertThat(played.getFirst().draft()).isPositive();
        assertThat(played.getFirst().heroesA()).allSatisfy(hero -> assertThat(hero.strength()).isPositive());
        assertThat(played.getLast().drafted()).isFalse();
        assertThat(played.getLast().draft()).isZero();
    }

    @Test
    void aHeroTeamsBanOftenAddsMoreThanOneNobodyWants() {
        var feared = UUID.randomUUID();
        var first = schedule.match("first", SAIGON, HANOI);
        for (int number = 1; number <= 5; number++) {
            first.banning(feared).game(number, some(5), some(5), number % 2 == 1 ? SAIGON : HANOI);
        }
        var picks = new ArrayList<>(List.of(feared));
        picks.addAll(some(4));
        schedule.match("second", SAIGON, HANOI).game(1, picks, some(5), null);

        var heroes = only(schedule.forecasts()).played().getFirst().heroesA();

        assertThat(heroes.getFirst().strength()).isPositive();
        assertThat(heroes.subList(1, 5)).allSatisfy(hero -> assertThat(hero.strength()).isNegative());
    }

    @Test
    void aRunOfWinsIsFormForSomeWeeksAndThenOnlyAResult() {
        schedule.match("first", SAIGON, HANOI).endsWith(3, 0);
        schedule.match("soon", SAIGON, HANOI, START.plus(3, ChronoUnit.DAYS));
        schedule.match("late", SAIGON, HANOI, START.plus(120, ChronoUnit.DAYS));

        var soon = schedule.forecasts().getFirst().lead();
        var late = schedule.forecasts().getLast().lead();

        assertThat(soon.form()).isPositive();
        assertThat(late.form()).isPositive().isLessThan(soon.form() / 10);
        assertThat(late.results()).isEqualTo(soon.results());
    }

    @Test
    void playersWithMoreGamesBehindThemSpeakForTheirTeam() {
        var first = schedule.match("first", SAIGON, HANOI);
        first.playedBy(VETERANS, NEWCOMERS.subList(0, 2)).game(1, some(5), some(5), SAIGON);
        first.playedBy(VETERANS, NEWCOMERS.subList(2, 4)).game(2, some(5), some(5), HANOI);
        schedule.starters.put(HANOI, VETERANS);
        schedule.starters.put(SAIGON, NEWCOMERS);
        schedule.match("second", SAIGON, HANOI);

        assertThat(only(schedule.forecasts()).lead().experience()).isNegative();
    }

    @Test
    void withoutARosterTheLastLineUpTells() {
        var first = schedule.match("first", SAIGON, DANANG);
        first.playedBy(VETERANS, some(5)).game(1, some(5), some(5), SAIGON);
        first.playedBy(VETERANS, some(5)).game(2, some(5), some(5), DANANG);
        schedule.match("second", SAIGON, DANANG);

        assertThat(only(schedule.forecasts()).lead().experience()).isPositive();
    }

    @Test
    void playersNobodyWroteDownTellNothing() {
        var first = schedule.match("first", SAIGON, HANOI);
        first.playedBy(VETERANS.subList(0, 2), List.of()).game(1, some(5), some(5), SAIGON);
        schedule.match("second", SAIGON, HANOI);

        assertThat(only(schedule.forecasts()).lead().experience()).isZero();
    }

    @Test
    void theRecordedGamesAndTheScoreAreNotCountedTwice() {
        var first = schedule.match("first", SAIGON, HANOI);
        first.game(1, HEROES.subList(0, 5), HEROES.subList(5, 10), SAIGON);
        first.endsWith(3, 1);
        schedule.match("second", SAIGON, HANOI);

        assertThat(only(schedule.forecasts()).gamesA()).isEqualTo(4);
    }

    @Test
    void theScoreOfAQualifierTellsNothingWithoutItsGames() {
        var qualifier = new Schedule(CompetitionType.QUALIFIER);
        qualifier.match("bare", SAIGON, HANOI).endsWith(3, 0);
        qualifier.match("next", SAIGON, HANOI);
        assertThat(qualifier.forecasts()).isEmpty();

        qualifier.match("bare").game(1, HEROES.subList(0, 5), HEROES.subList(5, 10), SAIGON);
        assertThat(only(qualifier.forecasts()).gamesA()).isEqualTo(1);
    }

    @ParameterizedTest
    @EnumSource(value = CompetitionType.class, names = {"SHOWMATCH", "SOLO"})
    void whatSaysNothingOfTheTeamsIsLeftOut(CompetitionType type) {
        var show = new Schedule(type);
        show.match("first", SAIGON, HANOI).endsWith(3, 0);
        show.match("second", SAIGON, HANOI);

        assertThat(show.forecasts()).isEmpty();
    }

    @Test
    void aMatchIsWonByItsGamesBeforeItsScoreIsWritten() {
        schedule.match("first", SAIGON, HANOI).endsWith(3, 0);
        var second = schedule.match("second", SAIGON, HANOI);
        for (int number = 1; number <= 3; number++) {
            second.game(number, HEROES.subList(0, 5), HEROES.subList(5, 10), SAIGON);
        }

        assertThat(only(schedule.forecasts()).right()).isTrue();
    }

    private static List<UUID> some(int count) {
        return IntStream.range(0, count).mapToObj(one -> UUID.randomUUID()).toList();
    }

    private static Forecast only(List<Forecast> forecasts) {
        assertThat(forecasts).hasSize(1);

        return forecasts.getFirst();
    }

    /** The matches of one competition, a day apart unless a test says when. */
    private static final class Schedule {
        private final CompetitionType type;
        private final List<Planned> matches = new ArrayList<>();
        private final Map<UUID, List<UUID>> starters = new HashMap<>();

        Schedule(CompetitionType type) {
            this.type = type;
        }

        Planned match(String key, UUID a, UUID b) {
            return match(key, a, b, START.plus(matches.size(), ChronoUnit.DAYS));
        }

        Planned match(String key, UUID a, UUID b, @Nullable Instant at) {
            matches.add(new Planned(key, a, b, at));

            return matches.getLast();
        }

        Planned match(String key) {
            return matches.stream().filter(match -> match.key.equals(key)).findFirst().orElseThrow();
        }

        List<Forecast> forecasts() {
            var competition = new ForecastCompetition(UUID.randomUUID(), type, TournamentStatus.ONGOING,
                    LocalDate.parse("2026-01-01"), TEAMS, starters, matches.stream().map(Planned::planned).toList(),
                    matches.stream().map(Planned::resolved).toList());

            return ForecastWalk.of(List.of(competition),
                    matches.stream().flatMap(match -> match.games.stream()).toList()).matches();
        }
    }

    private static final class Planned {
        private final String key;
        private final UUID a;
        private final UUID b;
        private final @Nullable Instant at;
        private final UUID seriesId = UUID.randomUUID();
        private final List<ForecastGame> games = new ArrayList<>();
        private List<UUID> bans = List.of();
        private List<UUID> playersA = List.of();
        private List<UUID> playersB = List.of();
        private int bestOf = 5;
        private @Nullable Integer scoreA;
        private @Nullable Integer scoreB;

        Planned(String key, UUID a, UUID b, @Nullable Instant at) {
            this.key = key;
            this.a = a;
            this.b = b;
            this.at = at;
        }

        void bestOf(int games) {
            bestOf = games;
        }

        void endsWith(int a, int b) {
            scoreA = a;
            scoreB = b;
        }

        /** Bans a hero from the games added from now on. */
        Planned banning(UUID hero) {
            bans = List.of(hero);

            return this;
        }

        /** Seats players in the games added from now on. */
        Planned playedBy(List<UUID> a, List<UUID> b) {
            playersA = a;
            playersB = b;

            return this;
        }

        /** The second team plays on the blue side, as sides change from game to game. */
        void game(int number, List<UUID> heroesA, List<UUID> heroesB, @Nullable UUID winner) {
            games.add(new ForecastGame(UUID.randomUUID(), seriesId, number,
                    winner == null ? null : winner.equals(b) ? Side.BLUE : Side.RED,
                    List.of(new Lineup(Side.BLUE, b, selections(heroesB), bans, playersB),
                            new Lineup(Side.RED, a, selections(heroesA), List.of(), playersA))));
        }

        Match planned() {
            return new Match(key, "GROUP", 1, null, bestOf, at, Slot.team(a), Slot.team(b), seriesId, null);
        }

        Resolved resolved() {
            return new Resolved(key, a, b, scoreA, scoreB, seriesId, true);
        }

        private static List<Selection> selections(List<UUID> heroes) {
            return heroes.stream().map(hero -> new Selection(hero, null)).toList();
        }
    }
}
