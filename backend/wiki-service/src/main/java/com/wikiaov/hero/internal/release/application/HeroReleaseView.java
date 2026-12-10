package com.wikiaov.hero.internal.release.application;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.hero.internal.history.domain.HeroHistoryDatePrecision;
import com.wikiaov.hero.internal.release.domain.HeroReleaseSourceKind;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** When a hero and its skins came out in a market (ADR-053), as Admin and the Wiki read it. */
public final class HeroReleaseView {
    private HeroReleaseView() {
    }

    /** The hero's own release, absent until recorded, and each recorded skin's release, by skin key. */
    public record Admin(
            String region,
            @Nullable Item hero,
            List<Item> skins
    ) {
    }

    /** Every recorded release of a market, for the review list. */
    public record Market(
            String region,
            List<Item> items
    ) {
    }

    /**
     * @param skinKey    the skin; absent for the hero's own release
     * @param sources    where it was read, the source the date rests on first
     * @param reviewedAt when an editor checked it against its sources; absent while it waits for review
     */
    public record Item(
            UUID heroId,
            @Nullable String skinKey,
            LocalDate releasedOn,
            HeroHistoryDatePrecision datePrecision,
            List<Source> sources,
            @Nullable String note,
            @Nullable Instant reviewedAt,
            long version,
            Instant updatedAt
    ) {
    }

    /** A place a release was read. */
    public record Source(
            HeroReleaseSourceKind kind,
            String url,
            @Nullable String note
    ) {
    }

    /** Every hero's own release in a market, for the hero library to show and order. */
    public record Heroes(
            String region,
            List<HeroEntry> releases
    ) {
    }

    /** One hero's release as readers see it; a hero with forms has one per form, keyed by the form's id. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record HeroEntry(
            UUID heroId,
            LocalDate releasedOn,
            HeroHistoryDatePrecision datePrecision,
            @Nullable String sourceUrl
    ) {
    }

    /** What readers see: the date, as much of it as is known, and the source it rests on. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Public(
            LocalDate releasedOn,
            HeroHistoryDatePrecision datePrecision,
            @Nullable String sourceUrl
    ) {
    }

    /**
     * What an import did: releases it recorded, corrected, found already the same, and kept because they were recorded
     * before and the import did not ask to replace them.
     */
    public record ImportResult(
            int created,
            int updated,
            int unchanged,
            int skipped
    ) {
    }
}
