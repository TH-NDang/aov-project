package com.wikiaov.community.tournament.internal.forecasts.domain;

import com.wikiaov.community.tournament.internal.forecasts.domain.Strengths.Power;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Match;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Slot;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionResults.Resolved;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.SplittableRandom;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.IntStream;
import org.jspecify.annotations.Nullable;

/**
 * The rest of a bracket, played over and over to count who wins it. Each time every team gets one strength out of those
 * it may have, which it keeps to the end: a team that beats a strong one in the semifinal is likelier to be strong in the
 * final too. Multiplying the chances of single matches would miss that.
 */
final class TitleRace {
    /** Enough to tell a chance to about a third of a point in a hundred. */
    private static final int TIMES = 20_000;
    private static final String WINNER = "WINNER";

    private final List<UUID> teams = new ArrayList<>();
    private final List<Tie> ties = new ArrayList<>();
    private final Map<String, Integer> places = new HashMap<>();

    private TitleRace() {
    }

    /** Who comes to a match: a team that is known, or else the winner or the loser of a match before it. */
    private record Comer(
            int team,
            int tie,
            boolean winner
    ) {
    }

    /** A match still open, at the score it stands at. */
    private record Tie(
            Comer a,
            Comer b,
            int need,
            int winsA,
            int winsB
    ) {
    }

    /**
     * The teams that may still win, the likeliest first; none where nobody can tell yet who may meet whom.
     * {@code begun} holds the forecasts of the competition's matches, which know the games already won.
     */
    static List<TitleChance> of(ForecastCompetition competition, Map<String, Forecast> begun, Strengths strengths,
            Function<UUID, Contender> contenders, Instant at) {
        var last = competition.openFinal();
        if (last == null) {
            return List.of();
        }

        var race = new TitleRace();
        race.draw(competition, begun);
        var place = race.places.get(last.key());

        return place == null
                ? List.of()
                : race.run(place, strengths, race.teams.stream().map(contenders).toList(), at,
                        new SplittableRandom(competition.id().getLeastSignificantBits()));
    }

    /** Matches stand in the plan after those their teams come from. */
    private void draw(ForecastCompetition competition, Map<String, Forecast> begun) {
        var results = competition.results();
        for (var match : competition.matches()) {
            var result = results.get(match.key());
            if (result == null || !result.consistent() || result.played()) {
                continue;
            }
            var a = comer(match.a(), result.teamAId());
            var b = comer(match.b(), result.teamBId());
            if (a != null && b != null) {
                places.put(match.key(), ties.size());
                ties.add(tie(match, result, a, b, begun.get(match.key())));
            }
        }
    }

    private @Nullable Comer comer(Slot slot, @Nullable UUID teamId) {
        if (teamId != null) {
            if (!teams.contains(teamId)) {
                teams.add(teamId);
            }
            return new Comer(teams.indexOf(teamId), -1, false);
        }
        var before = places.get(slot.matchKey());

        return before == null ? null : new Comer(-1, before, WINNER.equals(slot.type()));
    }

    private static Tie tie(Match match, Resolved result, Comer a, Comer b, @Nullable Forecast forecast) {
        var played = forecast == null ? List.<Forecast.Played>of() : forecast.played();

        return new Tie(a, b, match.bestOf() / 2 + 1, wins(played, result.teamAId()), wins(played, result.teamBId()));
    }

    private static int wins(List<Forecast.Played> played, @Nullable UUID teamId) {
        return teamId == null ? 0 : (int) played.stream().filter(game -> teamId.equals(game.winnerId())).count();
    }

    private List<TitleChance> run(int last, Strengths strengths, List<Contender> contenders, Instant at,
            SplittableRandom random) {
        var powers = contenders.stream().map(team -> strengths.power(team, at)).toList();
        var regions = contenders.stream().map(Contender::region).distinct().toList();
        var regionOf = contenders.stream().mapToInt(team -> regions.indexOf(team.region())).toArray();
        var abroad = regions.stream().map(region -> strengths.power(region, at)).toList();

        var titles = new int[teams.size()];
        var finals = new int[teams.size()];
        for (int time = 0; time < TIMES; time++) {
            var shared = draw(abroad, random);
            var drawn = draw(powers, random);
            for (int team = 0; team < drawn.length; team++) {
                drawn[team] += shared[regionOf[team]];
            }

            var end = play(last, drawn, random);
            titles[end.winner]++;
            finals[end.winner]++;
            finals[end.loser]++;
        }

        return IntStream.range(0, teams.size()).filter(team -> finals[team] > 0)
                .mapToObj(team -> new TitleChance(teams.get(team), titles[team] / (double) TIMES,
                        finals[team] / (double) TIMES))
                .sorted(Comparator.comparingDouble(TitleChance::title).thenComparingDouble(TitleChance::finalist)
                        .reversed())
                .toList();
    }

    private static double[] draw(List<Power> powers, SplittableRandom random) {
        return powers.stream().mapToDouble(power -> power.drawn(random)).toArray();
    }

    /** How a match ended, by the places of the teams. */
    private record End(
            int winner,
            int loser
    ) {
    }

    /** Plays the open matches once, up to {@code last}, with the strengths drawn for the teams. */
    private End play(int last, double[] strengths, SplittableRandom random) {
        var ends = new End[ties.size()];
        for (int i = 0; i <= last; i++) {
            var tie = ties.get(i);
            int a = who(tie.a, ends);
            int b = who(tie.b, ends);
            boolean won = won(tie, Outlook.dayLead(strengths[a] - strengths[b], random), random);
            ends[i] = won ? new End(a, b) : new End(b, a);
        }

        return ends[last];
    }

    private static int who(Comer comer, End[] ends) {
        return comer.tie < 0 ? comer.team : comer.winner ? ends[comer.tie].winner : ends[comer.tie].loser;
    }

    private static boolean won(Tie tie, double lead, SplittableRandom random) {
        double chance = Outlook.logistic(lead);
        int a = tie.winsA;
        int b = tie.winsB;
        while (a < tie.need && b < tie.need) {
            if (random.nextDouble() < chance) {
                a++;
            } else {
                b++;
            }
        }

        return a == tie.need;
    }
}
