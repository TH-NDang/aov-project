package com.wikiaov.community.tournament.internal.forecasts.application;

import com.wikiaov.community.tournament.internal.forecasts.application.ForecastViews.CertaintyRecord;
import com.wikiaov.community.tournament.internal.forecasts.application.ForecastViews.Expected;
import com.wikiaov.community.tournament.internal.forecasts.application.ForecastViews.FactorPush;
import com.wikiaov.community.tournament.internal.forecasts.application.ForecastViews.GameForecast;
import com.wikiaov.community.tournament.internal.forecasts.application.ForecastViews.HeroPush;
import com.wikiaov.community.tournament.internal.forecasts.application.ForecastViews.MatchChance;
import com.wikiaov.community.tournament.internal.forecasts.application.ForecastViews.MatchForecast;
import com.wikiaov.community.tournament.internal.forecasts.application.ForecastViews.TrackRecord;
import com.wikiaov.community.tournament.internal.forecasts.domain.Certainty;
import com.wikiaov.community.tournament.internal.forecasts.domain.Forecast;
import com.wikiaov.community.tournament.internal.forecasts.domain.Forecast.Played;
import com.wikiaov.community.tournament.internal.forecasts.domain.HeroStrength;
import com.wikiaov.community.tournament.internal.forecasts.domain.Outlook;
import com.wikiaov.community.tournament.internal.forecasts.domain.Outlook.ScoreChance;
import com.wikiaov.community.tournament.internal.forecasts.domain.TitleChance;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/** Words a forecast as the public answers show it, following the match game by game. */
final class ForecastAnswers {
    /** Chances are told to a tenth of a point in a hundred. */
    private static final double PRECISION = 1000;

    private ForecastAnswers() {
    }

    static TrackRecord record(Collection<Forecast> forecasts) {
        var decided = forecasts.stream().filter(forecast -> forecast.winnerId() != null).toList();

        return new TrackRecord((int) decided.stream().filter(Forecast::right).count(), decided.size());
    }

    /** How often forecasts were right at each level of certainty, from the least sure to the surest. */
    static List<CertaintyRecord> certainties(Collection<Forecast> forecasts) {
        var levels = forecasts.stream().collect(Collectors.groupingBy(forecast -> Certainty.of(
                rounded(forecast.outlook().match(forecast.bestOf(), 0, 0, 0)))));

        return Arrays.stream(Certainty.values()).map(level -> {
            var record = record(levels.getOrDefault(level, List.of()));

            return new CertaintyRecord(level, level.from(), record.right(), record.total());
        }).toList();
    }

    static List<TitleChance> titles(List<TitleChance> chances) {
        return chances.stream().map(chance -> new TitleChance(chance.teamId(), rounded(chance.title()),
                rounded(chance.finalist()))).toList();
    }

    static MatchChance chance(Forecast forecast) {
        var course = Course.of(forecast);

        return new MatchChance(forecast.key(), forecast.teamAId(), forecast.teamBId(), course.before.chance(),
                course.now == null ? null : course.now.chance(), forecast.fewGames());
    }

    static MatchForecast match(Forecast forecast) {
        var course = Course.of(forecast);

        return new MatchForecast(forecast.key(), forecast.teamAId(), forecast.teamBId(), forecast.gamesA(),
                forecast.gamesB(), forecast.fewGames(), course.before, factors(forecast), course.now, course.games,
                forecast.winnerId());
    }

    /** The match as it went: the outlook changes with every game won, and the next game of an open match comes last. */
    private record Course(
            Expected before,
            @Nullable Expected now,
            List<GameForecast> games
    ) {
        static Course of(Forecast forecast) {
            var outlook = forecast.outlook();
            var before = expected(outlook, forecast.bestOf(), 0, 0, 0);
            var games = new ArrayList<GameForecast>();
            int need = forecast.bestOf() / 2 + 1;
            int a = 0;
            int b = 0;
            Played current = null;
            for (var game : forecast.played()) {
                if (a == need || b == need) {
                    break;
                }
                games.add(game(outlook, forecast.bestOf(), a, b, game, game.number()));
                if (game.winnerId() == null) {
                    current = game;
                    break;
                }
                boolean won = game.winnerId().equals(forecast.teamAId());
                outlook = outlook.after(won);
                a += won ? 1 : 0;
                b += won ? 0 : 1;
            }

            boolean open = forecast.winnerId() == null;
            if (open && current == null) {
                games.add(game(outlook, forecast.bestOf(), a, b, null, a + b + 1));
            }
            boolean begun = !forecast.played().isEmpty();
            var now = open && begun
                    ? expected(outlook, forecast.bestOf(), a, b, current == null ? 0 : current.draft())
                    : null;

            return new Course(before, now, List.copyOf(games));
        }
    }

    private static Expected expected(Outlook outlook, int bestOf, int a, int b, double draft) {
        var scores = outlook.scores(bestOf, a, b, draft).stream()
                .map(score -> new ScoreChance(score.a(), score.b(), rounded(score.chance()))).toList();

        return new Expected(rounded(outlook.match(bestOf, a, b, draft)), scores);
    }

    private static GameForecast game(Outlook outlook, int bestOf, int a, int b, @Nullable Played game, int number) {
        double match = rounded(outlook.match(bestOf, a, b, 0));
        double chance = rounded(outlook.game(0));
        if (game == null || !game.drafted()) {
            return new GameForecast(game == null ? null : game.id(), number, a, b, match, chance, null, List.of(),
                    List.of(), game == null ? null : game.winnerId());
        }

        return new GameForecast(game.id(), number, a, b, match, chance, rounded(outlook.game(game.draft())),
                pushes(outlook, game.draft(), game.heroesA(), 1), pushes(outlook, game.draft(), game.heroesB(), -1),
                game.winnerId());
    }

    /** What each factor moves: the chance as it was against the chance were the teams alike in that alone. */
    private static List<FactorPush> factors(Forecast forecast) {
        double chance = forecast.outlook().match(forecast.bestOf(), 0, 0, 0);

        return forecast.lead().parts().entrySet().stream().filter(part -> part.getValue() != 0)
                .map(part -> new FactorPush(part.getKey(),
                        rounded(chance - forecast.without(part.getValue()).match(forecast.bestOf(), 0, 0, 0))))
                .toList();
    }

    /** What each hero moves: the chance with the whole draft against the chance were the hero an average one. */
    private static List<HeroPush> pushes(Outlook outlook, double draft, List<HeroStrength> heroes, int sign) {
        double chance = outlook.game(draft);

        return heroes.stream().map(hero -> new HeroPush(hero.heroId(),
                rounded(sign * (chance - outlook.game(draft - sign * hero.strength()))))).toList();
    }

    private static double rounded(double chance) {
        return Math.round(chance * PRECISION) / PRECISION;
    }
}
