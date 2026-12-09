package com.wikiaov.hero.internal.release.application;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.hero.internal.history.domain.HeroHistoryDatePrecision;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** When a hero and its skins came out in a market (ADR-052), as Admin and the Wiki read it. */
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

    /** @param skinKey the skin; absent for the hero's own release */
    public record Item(
            @Nullable String skinKey,
            LocalDate releasedOn,
            HeroHistoryDatePrecision datePrecision,
            @Nullable String sourceUrl,
            @Nullable String note,
            long version,
            Instant updatedAt
    ) {
    }

    /** What readers see: the date, as much of it as is known, and where it was read. */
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
