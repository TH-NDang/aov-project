package com.wikiaov.community.community.internal.library.domain;

import com.wikiaov.community.community.internal.library.domain.PlayerMatch.PlayedMatch;
import com.wikiaov.community.community.internal.library.domain.PlayerMatch.PlayedTeam;
import com.wikiaov.community.tournament.RecordedMatches.Game;
import com.wikiaov.community.tournament.RecordedMatches.Match;
import com.wikiaov.community.tournament.RecordedMatches.Player;
import com.wikiaov.community.tournament.RecordedMatches.Team;
import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Predicate;
import java.util.regex.MatchResult;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * Finds whom a player's-view video follows, and through which match, among the matches recorded in the days before it
 * came out (ADR-111). The heroes decide: a match counts as far as its player used the heroes the video shows. What is not
 * certain stays open, for a player's newest match is the right one only half of the time.
 */
public final class MatchFinder {
    /** The channels publish most of these videos within three days of the match, and the last ones after ten. */
    public static final Duration WINDOW = Duration.ofDays(12);
    /** A list this long tells the player by the heroes alone, when every one of them agrees. */
    private static final int TELLING = 3;
    private static final double LEAST_AGREED = 0.5;
    /** In the Vietnamese series the name right after its title is the player's: "… | <series> SGP Khoa". */
    private static final String SERIES = "góc nhìn tuyển thủ";
    private static final Pattern TAG = Pattern.compile("#[\\p{L}\\p{N}_]+");
    /** "#GP" is a programme of the Vietnamese channel, not the player GP. */
    private static final Pattern SHORT_TAG = Pattern.compile("#[\\p{L}\\p{N}_]{1,2}(?![\\p{L}\\p{N}_])");

    private MatchFinder() {
    }

    /**
     * @param words what its description says, as {@link PlayerWords} keeps it
     * @param games the games its description lists
     * @param heroIds the heroes it shows
     */
    public record Shown(
            String title,
            @Nullable String words,
            Instant publishedAt,
            List<VideoGame> games,
            List<UUID> heroIds
    ) {
    }

    /** Empty when the player is not certain either. {@code matches} may hold more than those of the days before it. */
    public static Optional<PlayerMatch> find(Shown video, Collection<Match> matches) {
        var played = matches.stream().filter(match -> !match.playedAt().isAfter(video.publishedAt())
                && match.playedAt().isAfter(video.publishedAt().minus(WINDOW))).toList();
        var said = SHORT_TAG.matcher(video.title()).replaceAll(" ");
        var afterSeries = new NamedIn(afterSeries(said));
        var title = new NamedIn(said);
        var tags = new NamedIn(TAG.matcher(said).results().map(MatchResult::group).collect(Collectors.joining(" ")));
        // The channels' own tags stand in the description.
        var words = new NamedIn(video.words() == null ? null : TAG.matcher(video.words()).replaceAll(" "));

        var all = played.stream().flatMap(match -> match.players().stream().map(player -> new Seat(match, player)))
                .toList();
        // The one player a title is tagged with, "#YANYAN", is the one whose screen it shows, whomever it names besides.
        var tagged = all.stream().filter(seat -> tags.player(seat.player().names())).toList();
        boolean byTag = players(tagged) == 1;
        var seats = byTag
                ? tagged
                : Stream.<Predicate<Seat>>of(seat -> afterSeries.player(seat.player().names()),
                        seat -> title.player(seat.player().names()),
                        seat -> words.playerOf(seat.teamNames(), seat.player().names()),
                        seat -> words.player(seat.player().names()))
                        .map(named -> all.stream().filter(named).toList()).filter(found -> !found.isEmpty())
                        .findFirst().orElse(List.of());
        boolean named = !seats.isEmpty();
        if (!named) {
            if (video.games().size() < TELLING) {
                return Optional.empty();
            }
            seats = all;
        }

        var scored = seats.stream().map(seat -> new Scored(seat, agreed(video, seat), teams(seat, title),
                teams(seat, words))).toList();
        var best = scored.stream().max(Scored.ORDER).orElse(null);
        if (best == null || !byTag && best.agreed() < (named ? LEAST_AGREED : 1)) {
            return Optional.empty();
        }
        var top = scored.stream().filter(one -> Scored.ORDER.compare(one, best) == 0).map(Scored::seat).toList();
        if (players(top) > 1) {
            top = calledByTeam(top, title);
        }
        if (top.isEmpty()) {
            return Optional.empty();
        }

        var seat = top.getFirst();
        boolean certain = top.size() == 1 && best.agreed() >= LEAST_AGREED
                && (!video.games().isEmpty() || !video.heroIds().isEmpty() || opponentNamed(seat, title, words));
        return Optional.of(new PlayerMatch(seat.player().id(), seat.player().name(),
                certain ? played(video, seat) : null));
    }

    private static long players(List<Seat> seats) {
        return seats.stream().map(seat -> seat.player().id()).distinct().count();
    }

    /**
     * Of players the title names alike, the one it calls by the team, as in "Yutan helpless against SGP Khoa". None when
     * it names a teammate too: then the video is about both, or about the other one.
     */
    private static List<Seat> calledByTeam(List<Seat> seats, NamedIn title) {
        var called = seats.stream().filter(seat -> title.playerOf(seat.teamNames(), seat.player().names())).toList();
        return players(called) == 1 && players(seats.stream()
                .filter(seat -> seat.player().teamId().equals(called.getFirst().player().teamId())).toList()) == 1
                        ? called
                        : List.of();
    }

    private static String afterSeries(String title) {
        var text = TitleReading.lower(title);
        int at = text.lastIndexOf(SERIES);
        return at < 0
                ? ""
                : title.length() == text.length()
                        ? title.substring(at + SERIES.length())
                        : text.substring(at + SERIES.length());
    }

    /** How much of what the video shows the player did in this match, from 0 to 1. */
    private static double agreed(Shown video, Seat seat) {
        if (!video.games().isEmpty()) {
            long same = video.games().stream().filter(game -> game.heroId() != null)
                    .filter(game -> game.heroId().equals(seat.heroIn(game.number()))).count();
            return (double) same / video.games().size();
        }
        if (video.heroIds().isEmpty()) {
            return 1;
        }
        var used = seat.heroes();
        return (double) video.heroIds().stream().filter(used::contains).count() / video.heroIds().size();
    }

    private static int teams(Seat seat, NamedIn text) {
        return (int) seat.match().teams().stream().filter(team -> text.team(team.names())).count();
    }

    private static boolean opponentNamed(Seat seat, NamedIn title, NamedIn words) {
        return seat.match().teams().stream().filter(team -> !team.id().equals(seat.player().teamId()))
                .anyMatch(team -> title.team(team.names()) || words.team(team.names()));
    }

    private static PlayedMatch played(Shown video, Seat seat) {
        var match = seat.match();
        var shown = new HashSet<>(video.heroIds());
        var listed = video.games().stream().map(VideoGame::number).toList();
        var numbers = match.games().stream().map(Game::number)
                .filter(number -> listed.isEmpty() ? shown.contains(seat.heroIn(number)) : listed.contains(number))
                .toList();

        var teams = match.teams().stream()
                .sorted(Comparator.comparing((Team team) -> !team.id().equals(seat.player().teamId())))
                .map(team -> new PlayedTeam(team.id(), team.name(), team.shortName(), team.logoUrl(),
                        team.logoDarkUrl()))
                .toList();
        return new PlayedMatch(match.seriesId(), match.competitionId(), match.competitionName(), match.playedAt(),
                teams, numbers);
    }

    /** A player in one match. */
    private record Seat(
            Match match,
            Player player
    ) {
        @Nullable
        UUID heroIn(int number) {
            return match.games().stream().filter(game -> game.number() == number)
                    .map(game -> game.heroes().get(player.id())).filter(Objects::nonNull).findFirst().orElse(null);
        }

        List<String> teamNames() {
            return match.teams().stream().filter(team -> team.id().equals(player.teamId())).findFirst()
                    .map(Team::names).orElse(List.of());
        }

        Set<UUID> heroes() {
            var heroes = new HashSet<UUID>();
            match.games().stream().map(game -> game.heroes().get(player.id())).filter(Objects::nonNull)
                    .forEach(heroes::add);
            return heroes;
        }
    }

    private record Scored(
            Seat seat,
            double agreed,
            int inTitle,
            int inWords
    ) {
        static final Comparator<Scored> ORDER = Comparator.comparingDouble(Scored::agreed)
                .thenComparingInt(Scored::inTitle).thenComparingInt(Scored::inWords);
    }
}
