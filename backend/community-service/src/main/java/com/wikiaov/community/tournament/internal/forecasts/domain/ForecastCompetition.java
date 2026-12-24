package com.wikiaov.community.tournament.internal.forecasts.domain;

import com.wikiaov.community.tournament.CompetitiveRegion;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.CompetitionType;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.TournamentStatus;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Match;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Slot;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionResults.Resolved;
import java.time.LocalDate;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * A published competition cut down to what forecasts read: its matches with the teams and scores they have now, and
 * where its teams come from. {@code starters} are the players each team names as its first line-up.
 */
public record ForecastCompetition(
        UUID id,
        @Nullable CompetitionType type,
        @Nullable TournamentStatus status,
        @Nullable LocalDate startsOn,
        Map<UUID, Origin> teams,
        Map<UUID, List<UUID>> starters,
        List<Match> matches,
        List<Resolved> resolved
) {
    private static final Set<TournamentStatus> OVER = EnumSet.of(TournamentStatus.FINISHED, TournamentStatus.CANCELLED);

    public ForecastCompetition {
        teams = teams == null ? Map.of() : Map.copyOf(teams);
        starters = starters == null ? Map.of() : Map.copyOf(starters);
        matches = matches == null ? List.of() : List.copyOf(matches);
        resolved = resolved == null ? List.of() : List.copyOf(resolved);
    }

    /** Where a team comes from: the region an editor set, or else the one its country lies in. */
    public record Origin(
            @Nullable CompetitiveRegion region,
            @Nullable String country
    ) {
        @Nullable
        CompetitiveRegion plays() {
            return region == null ? CompetitiveRegion.ofCountry(country) : region;
        }
    }

    /**
     * Show matches are played for fun: nothing is learnt from them, and nobody asks who wins them. A contest of single
     * players says nothing of the strength of their teams.
     */
    boolean serious() {
        return type != CompetitionType.SHOWMATCH && type != CompetitionType.SOLO;
    }

    /**
     * Whether a result known only by its score counts. In qualifiers such scores come from one-sided first rounds
     * against teams nobody saw again, and forecasts were better without them (ADR-077).
     */
    boolean countsBareScores() {
        return type != CompetitionType.QUALIFIER;
    }

    /** What came of each match, by its key. */
    Map<String, Resolved> results() {
        return resolved.stream()
                .collect(Collectors.toMap(Resolved::key, Function.identity(), (first, second) -> first));
    }

    /**
     * The match that decides who wins the competition while it is still to be played: the only one a winner comes to and
     * nobody goes on from. None for a qualifier, which sends several teams on, and before the bracket has links.
     */
    @Nullable
    Match openFinal() {
        if (OVER.contains(status) || type == CompetitionType.QUALIFIER) {
            return null;
        }
        var goingOn = matches.stream().flatMap(match -> Stream.of(match.a(), match.b()))
                .filter(ForecastCompetition::takesWinner).map(Slot::matchKey).collect(Collectors.toSet());
        var ends = matches.stream().filter(match -> takesWinner(match.a()) || takesWinner(match.b()))
                .filter(match -> !goingOn.contains(match.key())).toList();
        if (ends.size() != 1) {
            return null;
        }
        var result = results().get(ends.getFirst().key());

        return result == null || result.played() ? null : ends.getFirst();
    }

    private static boolean takesWinner(@Nullable Slot slot) {
        return slot != null && "WINNER".equals(slot.type());
    }

    @Nullable
    CompetitiveRegion regionOf(UUID teamId) {
        var origin = teams.get(teamId);

        return origin == null ? null : origin.plays();
    }

    List<UUID> startersOf(UUID teamId) {
        return starters.getOrDefault(teamId, List.of());
    }
}
