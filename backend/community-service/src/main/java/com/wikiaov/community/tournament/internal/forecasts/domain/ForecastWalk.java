package com.wikiaov.community.tournament.internal.forecasts.domain;

import com.wikiaov.community.tournament.internal.forecasts.domain.ForecastGame.Lineup;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Match;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionResults.Resolved;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * Goes through the matches of all competitions in the order they were played, says what to expect of each from those
 * before it alone, and only then learns how it ended. The forecast of an old match is therefore the one a reader would
 * have seen before it, so counting how often forecasts were right is fair.
 */
public final class ForecastWalk {
    private final Map<UUID, List<ForecastGame>> games;
    private final Strengths strengths = new Strengths();
    private final Experience experience = new Experience();
    private final List<Forecast> forecasts = new ArrayList<>();

    private ForecastWalk(Collection<ForecastGame> games) {
        this.games = games.stream().filter(game -> game.number() != null)
                .sorted(Comparator.comparing(ForecastGame::number))
                .collect(Collectors.groupingBy(ForecastGame::seriesId));
    }

    /** What to expect of every match and competition. */
    public static ForecastBook of(Collection<ForecastCompetition> competitions, Collection<ForecastGame> games) {
        var walk = new ForecastWalk(games);
        competitions.stream().filter(ForecastCompetition::serious)
                .sorted(Comparator.comparing(ForecastCompetition::startsOn, Comparator.nullsLast(
                        Comparator.<LocalDate>naturalOrder())).thenComparing(ForecastCompetition::id))
                .flatMap(competition -> meetings(competition).stream())
                .sorted(Comparator.comparing(Meeting::at))
                .forEach(walk::meet);

        return new ForecastBook(List.copyOf(walk.forecasts), walk.titles(competitions));
    }

    /** The races for the titles still open, with all that is known by now. */
    private Map<UUID, List<TitleChance>> titles(Collection<ForecastCompetition> competitions) {
        var titles = new HashMap<UUID, List<TitleChance>>();
        for (var competition : competitions) {
            if (competition.serious() && competition.openFinal() != null) {
                var chances = titles(competition);
                if (!chances.isEmpty()) {
                    titles.put(competition.id(), chances);
                }
            }
        }

        return Map.copyOf(titles);
    }

    private List<TitleChance> titles(ForecastCompetition competition) {
        var known = meetings(competition).stream().map(Meeting::at).max(Comparator.naturalOrder());
        var begun = forecasts.stream().filter(forecast -> forecast.competitionId().equals(competition.id()))
                .collect(Collectors.toMap(Forecast::key, Function.identity(), (first, second) -> first));

        return known.map(at -> TitleRace.of(competition, begun, strengths, team -> contender(competition, team), at))
                .orElse(List.of());
    }

    /** A match of two known teams, and the moment that puts it between the others. */
    private record Meeting(
            ForecastCompetition competition,
            Match match,
            Resolved result,
            Instant at
    ) {
    }

    /**
     * The matches of a competition in the order of its plan. One without an hour counts as played at noon of its day,
     * and one without a day right after the match before it, or when the competition began.
     */
    private static List<Meeting> meetings(ForecastCompetition competition) {
        var results = competition.results();
        var meetings = new ArrayList<Meeting>();
        var last = noon(competition.startsOn());
        for (var match : competition.matches()) {
            var at = moment(match, last);
            var result = results.get(match.key());
            if (at != null && result != null && result.consistent() && result.teamAId() != null
                    && result.teamBId() != null) {
                meetings.add(new Meeting(competition, match, result, at));
            }
            last = at == null || last != null && at.isBefore(last) ? last : at;
        }

        return meetings;
    }

    private void meet(Meeting meeting) {
        var a = contender(meeting.competition, meeting.result.teamAId());
        var b = contender(meeting.competition, meeting.result.teamBId());
        var before = strengths.meeting(a, b, meeting.at);
        var played = play(meeting, a, b);

        // A match of two games may end level, and nothing can be said about a team never seen before.
        if (meeting.match.bestOf() % 2 == 1 && before.gamesA() > 0 && before.gamesB() > 0) {
            forecasts.add(new Forecast(meeting.competition.id(), meeting.match.key(), meeting.at, a.teamId(),
                    b.teamId(), meeting.match.bestOf(), before.lead(), before.variance(), before.gamesA(),
                    before.gamesB(), played, winner(meeting, played)));
        }
    }

    private Contender contender(ForecastCompetition competition, UUID teamId) {
        return new Contender(teamId, competition.regionOf(teamId),
                experience.of(teamId, competition.startersOf(teamId)));
    }

    /** Learns from the recorded games of a match, and from those only its score tells of. */
    private List<Forecast.Played> play(Meeting meeting, Contender a, Contender b) {
        var played = new ArrayList<Forecast.Played>();
        for (var game : games.getOrDefault(meeting.match.seriesId(), List.of())) {
            var lineupA = game.of(a.teamId());
            var lineupB = game.of(b.teamId());
            if (lineupA == null || lineupB == null) {
                continue;
            }
            boolean drafted = lineupA.complete() && lineupB.complete();
            var draft = drafted ? new Draft(lineupA.known(), lineupB.known(), bans(lineupA, lineupB)) : Draft.UNKNOWN;
            var winner = game.winnerId();
            played.add(new Forecast.Played(game.id(), Objects.requireNonNull(game.number()),
                    strengths.of(draft.heroesA(), meeting.at), strengths.of(draft.heroesB(), meeting.at), drafted,
                    winner));
            if (winner != null) {
                strengths.learn(a, b, draft, meeting.at, winner.equals(a.teamId()));
                experience.learn(lineupA);
                experience.learn(lineupB);
            }
        }

        if (meeting.result.played() && meeting.competition.countsBareScores()) {
            learnUnrecorded(meeting, a, b, played, a, meeting.result.scoreA());
            learnUnrecorded(meeting, a, b, played, b, meeting.result.scoreB());
        }
        return List.copyOf(played);
    }

    private static List<UUID> bans(Lineup a, Lineup b) {
        return Stream.concat(a.bans().stream(), b.bans().stream()).toList();
    }

    private void learnUnrecorded(Meeting meeting, Contender a, Contender b, List<Forecast.Played> played,
            Contender side, int score) {
        for (int won = wins(played, side.teamId()); won < Math.min(score, meeting.match.bestOf()); won++) {
            strengths.learn(a, b, meeting.at, side == a);
        }
    }

    private static @Nullable UUID winner(Meeting meeting, List<Forecast.Played> played) {
        if (meeting.result.winner() != null) {
            return meeting.result.winner();
        }
        int need = meeting.match.bestOf() / 2 + 1;

        return wins(played, meeting.result.teamAId()) >= need
                ? meeting.result.teamAId()
                : wins(played, meeting.result.teamBId()) >= need ? meeting.result.teamBId() : null;
    }

    private static int wins(List<Forecast.Played> played, UUID teamId) {
        return (int) played.stream().filter(game -> teamId.equals(game.winnerId())).count();
    }

    private static @Nullable Instant moment(Match match, @Nullable Instant last) {
        if (match.scheduledAt() != null) {
            return match.scheduledAt();
        }

        return match.day() == null ? last : noon(match.day());
    }

    private static @Nullable Instant noon(@Nullable LocalDate day) {
        return day == null ? null : day.atTime(LocalTime.NOON).toInstant(ZoneOffset.UTC);
    }
}
