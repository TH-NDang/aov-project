package com.wikiaov.community.tournament.internal.planning.domain;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.CompetitionType;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Team;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Tournament;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.TournamentPlacement;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.TournamentStatus;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Match;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Stage;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionResults.Resolved;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * A published competition cut down to what a list says about it. One that is on, still to come or only just over keeps
 * its schedule and tables, which lists show; one that is long over keeps its name, days and circuit, and what tells its
 * champion: the first two places of its final table or, where it has none, the bracket of the stage played last.
 */
public final class CompetitionCard {
    /** How long after its last day a competition keeps its matches. */
    public static final int DAYS_WHOLE = 45;

    private static final Set<String> TOP_PLACES = Set.of("1", "2");
    private static final String LEAGUE = "ROUND_ROBIN";

    private CompetitionCard() {
    }

    public static CompetitionSnapshot of(CompetitionSnapshot snapshot, LocalDate today) {
        return longOver(snapshot.tournament(), today) ? result(snapshot) : schedule(snapshot);
    }

    /** A competition an editor still marks as on is not over, whatever its dates say; nor is one without dates. */
    private static boolean longOver(Tournament tournament, LocalDate today) {
        var last = tournament.endsOn() == null ? tournament.startsOn() : tournament.endsOn();

        return tournament.status() != TournamentStatus.ONGOING && last != null
                && last.plusDays(DAYS_WHOLE).isBefore(today);
    }

    private static CompetitionSnapshot schedule(CompetitionSnapshot snapshot) {
        return new CompetitionSnapshot(snapshot.tournament().listed(snapshot.tournament().placements()),
                snapshot.plan(), snapshot.teams(), Map.of(), Map.of(), List.of(), snapshot.resolved(),
                snapshot.standings(), snapshot.organizer(), snapshot.circuit(), Map.of());
    }

    private static CompetitionSnapshot result(CompetitionSnapshot snapshot) {
        var tournament = snapshot.tournament();
        var top = tournament.placements().stream().filter(CompetitionCard::top).toList();
        var last = recorded(tournament, top) ? null : bracketPlayedLast(snapshot.plan());
        var matches = last == null
                ? List.<Match>of()
                : snapshot.plan().matches().stream().filter(match -> last.code().equals(match.stageCode())).toList();
        var keys = matches.stream().map(Match::key).collect(Collectors.toSet());
        var resolved = snapshot.resolved().stream().filter(row -> keys.contains(row.key())).toList();

        return new CompetitionSnapshot(tournament.listed(top),
                snapshot.plan().listed(last == null ? List.of() : List.of(last), matches),
                named(snapshot, top, matches, resolved), Map.of(), Map.of(), List.of(), resolved, List.of(),
                snapshot.organizer(), snapshot.circuit(), Map.of());
    }

    private static boolean top(TournamentPlacement line) {
        return line.place() != null && TOP_PLACES.contains(line.place().strip());
    }

    /**
     * Whether readers know the champion without the bracket: the final table has a single first place, or an editor
     * typed the result. A qualifier may send several teams on, so it names no champion by its bracket either.
     */
    private static boolean recorded(Tournament tournament, List<TournamentPlacement> top) {
        long first = top.stream().filter(line -> "1".equals(line.place().strip()) && filled(line.teamName())).count();
        var result = tournament.result();

        return first == 1 || (result != null && filled(result.winnerName()))
                || tournament.competitionType() == CompetitionType.QUALIFIER;
    }

    /**
     * The stage played last, by the earliest match of each since imported plans do not store them in that order, when
     * it is a bracket. Stages without a dated match come last, in the plan's order.
     */
    private static @Nullable Stage bracketPlayedLast(CompetitionPlan plan) {
        var starts = new LinkedHashMap<String, Instant>();
        var played = new HashSet<String>();
        for (var match : plan.matches()) {
            played.add(match.stageCode());
            if (match.scheduledAt() != null) {
                starts.merge(match.stageCode(), match.scheduledAt(), (a, b) -> a.isBefore(b) ? a : b);
            }
        }

        return plan.stages().stream().filter(stage -> played.contains(stage.code()))
                .sorted(Comparator.comparing(stage -> starts.getOrDefault(stage.code(), Instant.MAX)))
                .reduce((before, after) -> after)
                .filter(stage -> !LEAGUE.equals(stage.format()))
                .orElse(null);
    }

    /** The teams the kept lines and matches name, by id or by one of their names as an older result does. */
    private static Map<UUID, Team> named(CompetitionSnapshot snapshot, List<TournamentPlacement> top,
            List<Match> matches, List<Resolved> resolved) {
        var ids = Stream.of(top.stream().map(TournamentPlacement::teamId),
                matches.stream().flatMap(match -> Stream.of(match.a().teamId(), match.b().teamId())),
                resolved.stream().flatMap(row -> Stream.of(row.teamAId(), row.teamBId())))
                .flatMap(part -> part).filter(Objects::nonNull).collect(Collectors.toSet());
        var names = top.stream().map(TournamentPlacement::teamName).filter(Objects::nonNull).map(String::strip)
                .collect(Collectors.toSet());
        var result = snapshot.tournament().result();
        if (result != null) {
            Stream.of(result.winnerName(), result.runnerUpName()).filter(Objects::nonNull).forEach(names::add);
        }

        var teams = new LinkedHashMap<UUID, Team>();
        snapshot.teams().forEach((id, team) -> {
            if (ids.contains(id) || names.contains(team.name()) || names.contains(team.shortName())) {
                teams.put(id, team);
            }
        });
        return teams;
    }

    private static boolean filled(@Nullable String value) {
        return value != null && !value.isBlank();
    }
}
