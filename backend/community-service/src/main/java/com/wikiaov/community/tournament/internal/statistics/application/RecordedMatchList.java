package com.wikiaov.community.tournament.internal.statistics.application;

import com.wikiaov.community.tournament.RecordedMatches;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.SourceFault;
import com.wikiaov.community.tournament.internal.games.domain.SourceCorrections;
import com.wikiaov.community.tournament.internal.planning.persistence.CompetitionPlanRepository;
import com.wikiaov.community.tournament.internal.statistics.persistence.PublishedLineups;
import com.wikiaov.community.tournament.internal.statistics.persistence.PublishedMatchGames;
import com.wikiaov.community.tournament.internal.statistics.persistence.PublishedMatchGames.MatchGame;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** The recorded matches of published competitions, put together from their published games. */
@Component
class RecordedMatchList implements RecordedMatches {
    private final CompetitionPlanRepository plans;
    private final PublishedLineups lineups;
    private final PublishedMatchGames games;

    RecordedMatchList(CompetitionPlanRepository plans, PublishedLineups lineups, PublishedMatchGames games) {
        this.plans = plans;
        this.lineups = lineups;
        this.games = games;
    }

    @Override
    @Transactional(readOnly = true)
    public List<Match> playedBetween(Instant from, Instant until) {
        var played = games.playedBetween(from, until);
        var competitions = played.stream().map(MatchGame::competitionId).filter(Objects::nonNull)
                .collect(Collectors.toSet());
        if (competitions.isEmpty()) {
            return List.of();
        }

        var published = new HashSet<>(plans.publishedAmong(competitions));
        var bySeries = new LinkedHashMap<UUID, List<MatchGame>>();
        played.stream().filter(game -> game.seriesId() != null && game.number() != null)
                .filter(game -> published.contains(game.competitionId()))
                .forEach(game -> bySeries.computeIfAbsent(game.seriesId(), ignored -> new ArrayList<>()).add(game));
        return bySeries.values().stream().map(RecordedMatchList::match).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public String revision() {
        return lineups.publications() + "|" + plans.publications();
    }

    /** The games of one match; the last one published names its teams and players. */
    static Match match(List<MatchGame> games) {
        var teams = new LinkedHashMap<UUID, Team>();
        var players = new LinkedHashMap<UUID, Player>();
        for (var game : games) {
            for (var seat : game.seats()) {
                if (seat.teamId() == null) {
                    continue;
                }
                // A team counts where no player of it was recorded either.
                teams.put(seat.teamId(), team(seat.teamId(), game));
                if (seat.playerId() != null) {
                    players.put(seat.playerId(), player(seat.playerId(), seat.teamId(), game));
                }
            }
        }

        var last = games.getLast();
        return new Match(last.seriesId(), last.competitionId(), text(last.competitionName()), last.playedAt(),
                List.copyOf(teams.values()), List.copyOf(players.values()),
                games.stream().map(game -> new Game(game.number(), heroes(game))).toList());
    }

    private static Map<UUID, UUID> heroes(MatchGame game) {
        var heroes = new HashMap<UUID, UUID>();
        for (var seat : game.seats()) {
            if (seat.playerId() != null && seat.hero() != null && seat.hero().id() != null && !SourceCorrections
                    .unsettled(game.sourceCorrections(), SourceFault.PICK, seat.teamId(), seat.hero())) {
                heroes.put(seat.playerId(), seat.hero().id());
            }
        }
        return heroes;
    }

    private static Team team(UUID id, MatchGame game) {
        var named = game.teams().get(id);
        if (named == null) {
            return new Team(id, "", null, null, null, List.of());
        }
        return new Team(id, text(named.name()), named.shortName(), named.logoUrl(), named.logoDarkUrl(),
                names(Stream.concat(Stream.of(text(named.name()), text(named.shortName())), named.aliases().stream())));
    }

    private static Player player(UUID id, UUID teamId, MatchGame game) {
        var named = game.players().get(id);
        var nickname = named == null ? "" : text(named.nickname());
        var shown = game.shownNames().getOrDefault(id, nickname);
        return new Player(id, shown, teamId, names(Stream.concat(Stream.of(shown, nickname),
                named == null ? Stream.empty() : named.aliases().stream())));
    }

    private static List<String> names(Stream<@Nullable String> names) {
        return names.filter(Objects::nonNull).map(String::strip).filter(name -> !name.isEmpty()).distinct().toList();
    }

    private static String text(@Nullable String value) {
        return value == null ? "" : value.strip();
    }
}
