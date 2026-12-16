package com.wikiaov.hero.internal.history.application;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.hero.internal.history.domain.HeroHistoryDatePrecision;
import com.wikiaov.hero.internal.history.domain.HeroHistoryKind;
import com.wikiaov.hero.internal.release.application.HeroReleaseView;
import com.wikiaov.media.MediaAssetReference;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** The editorial moments of a hero's history (ADR-044), as Admin and the Wiki read them. */
public final class HeroHistoryView {
    private HeroHistoryView() {
    }

    /** Every entry with its words in every locale, oldest first. */
    public record Admin(
            List<AdminEntry> items
    ) {
    }

    /**
     * @param happenedOn    absent for an old look whose day of change is not known, which lists after the dated ones
     * @param datePrecision absent together with {@code happenedOn}
     * @param images        each picture with what media knows of it; {@code asset} is {@code null} when the image is
     *                      gone
     */
    public record AdminEntry(
            UUID id,
            HeroHistoryKind kind,
            @Nullable LocalDate happenedOn,
            @Nullable HeroHistoryDatePrecision datePrecision,
            @Nullable UUID patchVariantId,
            @Nullable String formerName,
            @Nullable String sourceUrl,
            List<HeroHistoryEntryCommand.Text> texts,
            List<AdminImage> images,
            int sortOrder,
            long version,
            Instant updatedAt
    ) {
    }

    public record AdminImage(
            UUID assetId,
            @Nullable String label,
            @Nullable String skinKey,
            @Nullable MediaAssetReference asset
    ) {
    }

    /**
     * The published moments of a hero in the reader's language, oldest first.
     *
     * @param release when the hero came out in the market read, absent until recorded (ADR-053); the Wiki shows it as
     *                the release when no recorded patch introduced the hero
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Public(
            List<PublicEntry> items,
            HeroReleaseView.@Nullable Public release
    ) {
    }

    /**
     * @param happenedOn absent for an old look whose day of change is not known; the field is then left out
     * @param locale     the locale of {@code title} and {@code body}, which falls back as hero texts do
     * @param images     the pictures media can serve; a missing or retired image is left out
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PublicEntry(
            UUID id,
            HeroHistoryKind kind,
            @Nullable LocalDate happenedOn,
            @Nullable HeroHistoryDatePrecision datePrecision,
            @Nullable UUID patchVariantId,
            @Nullable String formerName,
            @Nullable String sourceUrl,
            String locale,
            String title,
            String body,
            List<PublicImage> images
    ) {
    }

    public record PublicImage(
            @Nullable String label,
            @Nullable String skinKey,
            MediaAssetReference asset
    ) {
    }

    public record Saved(
            UUID id,
            long version
    ) {
    }
}
