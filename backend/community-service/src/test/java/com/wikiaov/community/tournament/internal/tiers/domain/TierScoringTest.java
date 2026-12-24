package com.wikiaov.community.tournament.internal.tiers.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.data.Offset.offset;

import com.wikiaov.community.tournament.CompetitiveRegion;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.CompetitionType;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Series;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Team;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.TournamentStatus;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.TournamentTier;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.DraftRule;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Entry;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Stage;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionResults.Resolved;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

class TierScoringTest {
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 24);
    private static final List<UUID> VIETNAM = teams(4);
    private static final List<UUID> THAILAND = teams(4);
    private static final List<UUID> TAIWAN = teams(4);
    /** Teams that never went abroad. */
    private static final List<UUID> LOCAL = teams(8);
    private static final UUID CIRCUIT = UUID.randomUUID();

    private final Map<UUID, Map<Integer, Integer>> bans = new HashMap<>();
    private final Map<UUID, Integer> gameVideos = new HashMap<>();

    @Test
    void anInternationalEventOfTodayIsInTheHighestTier() {
        var worlds = worlds();

        var score = scores(worlds).get(worlds.id);

        assertThat(score.tier()).isEqualTo(TournamentTier.S);
        assertThat(score.facts().role()).isEqualTo(EventRole.INTERNATIONAL);
        assertThat(score.facts().usualPrizeUsd()).isEqualTo(500_000);
        assertThat(points(score, TierCriterion.PRIZE)).isEqualTo(20);
        assertThat(points(score, TierCriterion.DRAFT)).isEqualTo(10);
        assertThat(points(score, TierCriterion.YEAR)).isEqualTo(10);
    }

    @Test
    void aLeagueThatSendsTeamsAbroadStandsAboveOneThatDoesNot() {
        var league = league(VIETNAM);
        var second = league(LOCAL);

        var scores = scores(worlds(), league, second);

        assertThat(scores.get(league.id).tier()).isEqualTo(TournamentTier.A);
        assertThat(scores.get(league.id).facts().role()).isEqualTo(EventRole.TOP_LEAGUE);
        assertThat(scores.get(league.id).facts().abroad()).isEqualTo(4);
        assertThat(scores.get(second.id).facts().role()).isEqualTo(EventRole.SECOND_LEAGUE);
        assertThat(scores.get(second.id).tier()).isEqualTo(TournamentTier.B);
    }

    @Test
    void anEarlySeasonWithLittleMoneyAndRepeatedPicksStandsLower() {
        var now = league(VIETNAM);
        var then = league(VIETNAM).in(2018).prize("20,000 USD").drafted(DraftRule.STANDARD, 2);

        var scores = scores(worlds(), worlds().in(2018).prize("500,000 USD"), now, then);

        assertThat(scores.get(now.id).tier()).isEqualTo(TournamentTier.A);
        assertThat(scores.get(then.id).tier()).isEqualTo(TournamentTier.B);
        assertThat(points(scores.get(then.id), TierCriterion.DRAFT)).isEqualTo(2);
        assertThat(points(scores.get(then.id), TierCriterion.YEAR)).isEqualTo(2);
    }

    @Test
    void lostVideosTakePointsAndTheVideosOfSingleGamesGiveTheirShare() {
        var lost = league(VIETNAM).withoutVideo();
        var half = league(VIETNAM).withoutVideo();
        half.matches().forEach(match -> gameVideos.put(match.seriesId(), 1));

        var scores = scores(worlds(), lost, half);

        assertThat(points(scores.get(lost.id), TierCriterion.VIDEO)).isZero();
        assertThat(scores.get(half.id).facts().games()).isEqualTo(scores.get(half.id).facts().gamesWithVideo() * 2);
        assertThat(points(scores.get(half.id), TierCriterion.VIDEO)).isEqualTo(5);
    }

    @Test
    void aCancelledEventKeepsTheShareOfItsMatchesThatWasPlayed() {
        var whole = league(VIETNAM);
        var broken = league(VIETNAM).cancelledAfter(3);
        var never = league(VIETNAM).cancelledAfter(0);

        var scores = scores(worlds(), whole, broken, never);

        assertThat(scores.get(broken.id).facts().cancelled()).isTrue();
        assertThat(scores.get(broken.id).points())
                .isCloseTo(scores.get(whole.id).points() / 2, offset(0.1));
        assertThat(scores.get(never.id).points()).isZero();
        assertThat(scores.get(never.id).tier()).isEqualTo(TournamentTier.D);
    }

    @Test
    void aQualifierIsWorthWhatItLeadsTo() {
        var worlds = worlds();
        var part = league(THAILAND).ofType(CompetitionType.QUALIFIER).partOf(worlds);
        var alone = league(THAILAND).ofType(CompetitionType.QUALIFIER).inCircuit(CIRCUIT);
        var promotion = league(LOCAL).ofType(CompetitionType.QUALIFIER);

        var scores = scores(worlds.inCircuit(CIRCUIT), part, alone, promotion);

        assertThat(scores.get(part.id).facts().role()).isEqualTo(EventRole.INTERNATIONAL_QUALIFIER);
        assertThat(scores.get(alone.id).facts().role()).isEqualTo(EventRole.INTERNATIONAL_QUALIFIER);
        assertThat(scores.get(promotion.id).facts().role()).isEqualTo(EventRole.QUALIFIER);
    }

    @Test
    void aPartThatPicksNoTeamsIsNoQualifier() {
        var worlds = worlds();
        var home = league(VIETNAM);
        var women = league(LOCAL).partOf(worlds);
        var second = league(LOCAL).partOf(home);

        var scores = scores(worlds, home, women, second);

        assertThat(scores.get(women.id).facts().role()).isEqualTo(EventRole.INTERNATIONAL_PART);
        assertThat(scores.get(second.id).facts().role()).isEqualTo(EventRole.PART);
    }

    @Test
    void aShowMatchIsAlwaysInTheLastTier() {
        var show = league(VIETNAM).ofType(CompetitionType.SHOWMATCH);

        var score = scores(worlds(), show).get(show.id);

        assertThat(score.points()).isGreaterThan(40);
        assertThat(score.tier()).isEqualTo(TournamentTier.D);
    }

    @Test
    void aContestOfSinglePlayersIsAlwaysInTheLastTier() {
        var worlds = worlds();
        var solo = league(VIETNAM).ofType(CompetitionType.SOLO).partOf(worlds);

        var score = scores(worlds, solo).get(solo.id);

        assertThat(score.facts().role()).isEqualTo(EventRole.SOLO);
        assertThat(score.tier()).isEqualTo(TournamentTier.D);
    }

    @Test
    void theMeasureMovesWithTheEventsOfToday() {
        var league = league(VIETNAM).prize("250,000 USD");
        var before = points(scores(worlds(), league).get(league.id), TierCriterion.PRIZE);

        var after = points(scores(worlds().prize("2,000,000 USD"), league).get(league.id), TierCriterion.PRIZE);

        assertThat(after).isLessThan(before);
    }

    @Test
    void theRulesSayWhatEventsAreHeldAgainst() {
        var worlds = worlds();
        var first = result(worlds, worlds().in(2018), league(VIETNAM)).rules();

        assertThat(first.usual()).isEqualTo(new TierRules.Usual(500_000L, DraftRule.GLOBAL, 4));
        assertThat(first.events()).containsExactly(worlds.id);
        assertThat(first.criteria().values().stream().mapToInt(Integer::intValue).sum()).isEqualTo(100);

        assertThat(result(worlds()).rules().samePointsAs(first)).isTrue();
        assertThat(result(worlds().prize("2,000,000 USD")).rules().samePointsAs(first)).isFalse();
    }

    @Test
    void whatIsNotKnownYetLeavesItsWeightToTheRest() {
        var begun = league(VIETNAM).drafted(null, null).withStatus(TournamentStatus.ONGOING).unplayed();

        var score = scores(worlds(), begun).get(begun.id);

        assertThat(points(score, TierCriterion.VIDEO)).isNull();
        assertThat(points(score, TierCriterion.DRAFT)).isNull();
        double known = score.parts().stream().filter(part -> part.points() != null)
                .mapToDouble(TierScore.Part::points).sum();
        assertThat(score.points()).isCloseTo(known / 0.8, offset(0.1));
    }

    @Test
    void anEventIsJudgedOnceItHasBegunWithTeams() {
        var next = league(VIETNAM).in(2027).withStatus(TournamentStatus.UPCOMING).unplayed();
        var empty = league(List.of());

        assertThat(scores(worlds(), next, empty)).doesNotContainKeys(next.id, empty.id);
    }

    private Map<UUID, TierScore> scores(Event... events) {
        return result(events).scores();
    }

    private TierScoring.Result result(Event... events) {
        return TierScoring.of(Arrays.stream(events).map(Event::rated).toList(), new RecordedGames(gameVideos, bans),
                Map.of(LocalDate.of(2026, 2, 1), Map.of("VND", BigDecimal.valueOf(25_000))), TODAY);
    }

    private static Double points(TierScore score, TierCriterion criterion) {
        return score.parts().stream().filter(part -> part.criterion() == criterion).findFirst().orElseThrow()
                .points();
    }

    private Event worlds() {
        var teams = new ArrayList<UUID>();
        for (int place = 0; place < 4; place++) {
            teams.addAll(List.of(VIETNAM.get(place), THAILAND.get(place), TAIWAN.get(place)));
        }
        return new Event(teams).ofType(CompetitionType.CUP).prize("500,000 USD").drafted(DraftRule.GLOBAL, 4);
    }

    private Event league(List<UUID> teams) {
        return new Event(teams).prize("6,500,000,000 vnd").drafted(DraftRule.GLOBAL, 4);
    }

    private static List<UUID> teams(int count) {
        return Stream.generate(UUID::randomUUID).limit(count).toList();
    }

    /** A finished league of this year, every team of which meets the next ones, each match with a video. */
    private final class Event {
        private static final int GAMES_WON = 2;

        private final UUID id = UUID.randomUUID();
        private final List<UUID> teams;
        private CompetitionType type = CompetitionType.LEAGUE;
        private TournamentStatus status = TournamentStatus.FINISHED;
        private UUID parent;
        private UUID circuit;
        private int year = 2026;
        private String prize;
        private DraftRule rule;
        private String video = "https://www.youtube.com/watch?v=abcdefghijk";
        private List<Resolved> matches;

        private Event(List<UUID> teams) {
            this.teams = teams;
            this.matches = new ArrayList<>();
            for (int one = 0; one < teams.size(); one++) {
                for (int other = one + 1; other < teams.size(); other++) {
                    // Teams win and lose in turn, so each of them wins about half of its matches.
                    boolean first = (one + other) % 2 == 0;
                    matches.add(new Resolved(one + "-" + other, teams.get(one), teams.get(other),
                            first ? GAMES_WON : 0, first ? 0 : GAMES_WON, UUID.randomUUID(), true));
                }
            }
        }

        private Event ofType(CompetitionType value) {
            type = value;
            return this;
        }

        private Event withStatus(TournamentStatus value) {
            status = value;
            return this;
        }

        private Event partOf(Event main) {
            parent = main.id;
            return this;
        }

        private Event inCircuit(UUID page) {
            circuit = page;
            return this;
        }

        private Event in(int value) {
            year = value;
            return this;
        }

        private Event prize(String text) {
            prize = text;
            return this;
        }

        private Event drafted(DraftRule value, Integer bansOfSide) {
            rule = value;
            bans.remove(id);
            if (bansOfSide != null) {
                bans.put(id, Map.of(bansOfSide, 10));
            }
            return this;
        }

        private Event withoutVideo() {
            video = "https://liquipedia.net/honorofkings/League";
            return this;
        }

        private Event unplayed() {
            return playedUntil(0);
        }

        private Event cancelledAfter(int count) {
            return withStatus(TournamentStatus.CANCELLED).playedUntil(count);
        }

        private Event playedUntil(int count) {
            var cut = new ArrayList<Resolved>();
            for (var match : matches) {
                cut.add(cut.size() < count
                        ? match
                        : new Resolved(match.key(), match.teamAId(), match.teamBId(), null, null, match.seriesId(),
                                true));
            }
            matches = cut;
            return this;
        }

        private List<Resolved> matches() {
            return matches;
        }

        private RatedEvent rated() {
            var named = new HashMap<UUID, Team>();
            teams.forEach(team -> named.put(team, new Team("team", "Team", null, null, null, List.of(), null,
                    VIETNAM.contains(team) || LOCAL.contains(team)
                            ? CompetitiveRegion.VN
                            : THAILAND.contains(team) ? CompetitiveRegion.TH : CompetitiveRegion.TW)));
            var series = new HashMap<UUID, Series>();
            matches.forEach(match -> series.put(match.seriesId(), new Series("match", id, "Match", "MAIN",
                    match.teamAId(), match.teamBId(), 3, null, video, null)));
            var stage = new Stage("MAIN", "Main", "ROUND_ROBIN", 3, 1, 1, 0, 1, null, null, rule, null, null, null,
                    null);

            return new RatedEvent(id, parent, circuit, type, status, year, LocalDate.of(year, 2, 1),
                    LocalDate.of(year, 4, 1),
                    teams.stream().map(team -> new Entry(team, null, null, null)).toList(), List.of(stage), prize,
                    "VND", List.of(), named, matches, series);
        }
    }
}
