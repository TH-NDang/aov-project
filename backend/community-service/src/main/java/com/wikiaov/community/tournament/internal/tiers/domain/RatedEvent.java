package com.wikiaov.community.tournament.internal.tiers.domain;

import com.wikiaov.community.tournament.CompetitiveRegion;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.CompetitionType;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Series;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Team;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.TournamentStatus;
import com.wikiaov.community.tournament.internal.domain.VideoLinks;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Entry;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Prize;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Stage;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionResults.Resolved;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** What a published tournament brings to its tier, cut out of the copy readers see. */
public record RatedEvent(
        UUID id,
        @Nullable UUID parentId,
        @Nullable UUID circuitPageId,
        CompetitionType type,
        TournamentStatus status,
        @Nullable Integer year,
        @Nullable LocalDate startsOn,
        @Nullable LocalDate endsOn,
        List<Entry> entrants,
        List<Stage> stages,
        @Nullable String prizePool,
        @Nullable String currency,
        List<Prize> prizes,
        Map<UUID, Team> teams,
        List<Resolved> resolved,
        Map<UUID, Series> series
) {
    static final int LEAST_REGIONS = 3;
    private static final int LEAST_TEAMS = 2;

    public RatedEvent {
        type = type == null ? CompetitionType.UNKNOWN : type;
        status = status == null ? TournamentStatus.UNKNOWN : status;
        entrants = entrants == null ? List.of() : List.copyOf(entrants);
        stages = stages == null ? List.of() : List.copyOf(stages);
        prizes = prizes == null ? List.of() : List.copyOf(prizes);
        teams = teams == null ? Map.of() : Map.copyOf(teams);
        resolved = resolved == null ? List.of() : List.copyOf(resolved);
        series = series == null ? Map.of() : Map.copyOf(series);
    }

    /** The teams that take part; one that withdrew does not count. */
    List<UUID> playing() {
        return entrants.stream().filter(Entry::plays).map(Entry::teamId).distinct().toList();
    }

    List<Resolved> played() {
        return resolved.stream().filter(Resolved::played).toList();
    }

    /** The played matches no video of the whole match shows; their games may have videos of their own. */
    public List<UUID> matchesWithoutVideo() {
        return played().stream().map(Resolved::seriesId).filter(Objects::nonNull).filter(id -> !watchable(id))
                .toList();
    }

    /** Whether a video of the whole match is linked, as its main one or beside it. */
    boolean watchable(@Nullable UUID seriesId) {
        var match = seriesId == null ? null : series.get(seriesId);

        return match != null && (VideoLinks.playable(match.sourceUrl())
                || match.otherVideos().stream().anyMatch(video -> VideoLinks.playable(video.url())));
    }

    boolean cancelled() {
        return status == TournamentStatus.CANCELLED;
    }

    /**
     * An event is judged once it has teams and has begun: before that, most of what counts is not known yet. A contest of
     * single players never is, as every criterion reads the teams.
     */
    boolean judged(LocalDate today) {
        if (solo()) {
            return false;
        }

        boolean begun = switch (status) {
            case ONGOING, FINISHED, CANCELLED -> true;
            default -> startsOn != null && !startsOn.isAfter(today) || !played().isEmpty();
        };

        return begun && playing().size() >= LEAST_TEAMS;
    }

    boolean over(LocalDate today) {
        return switch (status) {
            case FINISHED, CANCELLED -> true;
            case ONGOING -> false;
            default -> lastDay() != null && lastDay().isBefore(today);
        };
    }

    @Nullable
    LocalDate firstDay() {
        return startsOn != null ? startsOn : endsOn;
    }

    @Nullable
    LocalDate lastDay() {
        return endsOn != null ? endsOn : startsOn;
    }

    /** The year it was decided in. */
    @Nullable
    Integer season() {
        return lastDay() == null ? year : Integer.valueOf(lastDay().getYear());
    }

    /** Whether it is played for no place: a show match, a friendly, a training camp. */
    boolean show() {
        return type == CompetitionType.SHOWMATCH || type == CompetitionType.OTHER;
    }

    boolean solo() {
        return type == CompetitionType.SOLO;
    }

    /** Whether it picks teams for another event, as a wildcard or a promotion round does. */
    boolean qualifies() {
        return type == CompetitionType.QUALIFIER;
    }

    /** Whether it is a part of another event or picks teams for one. */
    boolean leadsOn() {
        return parentId != null || qualifies();
    }

    /** A main event with teams of three regions or more, none of them more than half of the field, rounded up. */
    boolean international() {
        if (leadsOn() || show() || solo()) {
            return false;
        }

        var playing = playing();
        var regions = new HashMap<String, Integer>();
        playing.stream().map(this::region).filter(Objects::nonNull)
                .forEach(region -> regions.merge(region, 1, Integer::sum));

        return regions.size() >= LEAST_REGIONS
                && regions.values().stream().allMatch(count -> count <= (playing.size() + 1) / 2);
    }

    private @Nullable String region(UUID teamId) {
        var team = teams.get(teamId);
        if (team == null) {
            return null;
        }

        var region = team.region() == null ? CompetitiveRegion.ofCountry(team.country()) : team.region();
        if (region != null) {
            return region.name();
        }
        return team.country() == null || team.country().isBlank() ? null : team.country().strip();
    }
}
