package com.wikiaov.community.tournament.internal.application;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import com.wikiaov.community.platform.PageSlice;
import com.wikiaov.community.tournament.internal.archive.persistence.VersionedRecord;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.BuildRole;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class TournamentViews {
    private TournamentViews() {
    }

    public record Create<T>(
            T content
    ) {
    }

    public record Update<T>(
            Long version,
            T content
    ) {
    }

    public record Version(
            Long version
    ) {
    }

    public record View<T>(
            UUID id,
            long version,
            Instant createdAt,
            Instant updatedAt,
            T content,
            List<String> missingFields,
            Instant publishedAt,
            Instant deletedAt
    ) {
        public View(UUID id, long version, Instant createdAt, Instant updatedAt, T content,
                List<String> missingFields, Instant publishedAt) {
            this(id, version, createdAt, updatedAt, content, missingFields, publishedAt, null);
        }
    }

    /**
     * A row of a ranked list with what explains its place: the day of its last activity and how it relates to the
     * context the picker was opened in. Both are left out when they do not apply.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Ranked<T>(
            @JsonUnwrapped View<T> view,
            LocalDate lastActiveOn,
            String context
    ) {
        public static <T> PageSlice<Ranked<T>> unranked(PageSlice<View<T>> page) {
            return page.map(row -> new Ranked<>(row, null, null));
        }
    }

    public record TournamentStats(
            UUID tournamentId,
            long teams,
            long matches,
            long played
    ) {
    }

    /**
     * How much of the games of a tournament is recorded. `games` are the records there are and `missing` the games a
     * score tells of that have none. Every part is a sum of how much of it each game holds, between 0 and 1: nine
     * players of ten count 0.9; `due` says of how many games that part is counted, since a game whose broadcast is gone
     * is not asked for what only a video shows. `published` games are on Stream, `changed` ones were edited since.
     */
    public record TournamentRecording(
            UUID tournamentId,
            long games,
            long missing,
            long published,
            long changed,
            double result,
            double picks,
            double players,
            double mvp,
            double spells,
            double enchantments,
            double arcana,
            double items,
            RecordingDue due
    ) {
    }

    /** Of how many games each part of a tournament's recording is counted. */
    public record RecordingDue(
            double result,
            double picks,
            double players,
            double mvp,
            double spells,
            double enchantments,
            double arcana,
            double items
    ) {
    }

    /** The role a new step of a build starts with, by item; an item that is absent starts as part of the build. */
    public record BuildRoles(
            Map<UUID, BuildRole> items
    ) {
    }

    public static <T> View<T> view(VersionedRecord row, T content) {
        return new View<>(row.getId(), row.getVersion(), row.getCreatedAt(), row.getUpdatedAt(), content, List.of(),
                null, row.getDeletedAt());
    }
}
