package com.wikiaov.community.tournament.internal.forecasts.domain;

import com.wikiaov.community.tournament.CompetitiveRegion;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.CompetitionType;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Match;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionResults.Resolved;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * A published competition cut down to what forecasts read: its matches with the teams and scores they have now, and
 * where its teams come from. {@code starters} are the players each team names as its first line-up.
 */
public record ForecastCompetition(
        UUID id,
        @Nullable CompetitionType type,
        @Nullable LocalDate startsOn,
        Map<UUID, Origin> teams,
        Map<UUID, List<UUID>> starters,
        List<Match> matches,
        List<Resolved> resolved
) {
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

    /** Show matches are played for fun: nothing is learnt from them, and nobody asks who wins them. */
    boolean serious() {
        return type != CompetitionType.SHOWMATCH;
    }

    /**
     * Whether a result known only by its score counts. In qualifiers such scores come from one-sided first rounds
     * against teams nobody saw again, and forecasts were better without them (ADR-077).
     */
    boolean countsBareScores() {
        return type != CompetitionType.QUALIFIER;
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
