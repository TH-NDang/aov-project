package com.wikiaov.hero.internal.history.application;

import com.wikiaov.hero.internal.history.domain.HeroHistoryDatePrecision;
import com.wikiaov.hero.internal.history.domain.HeroHistoryKind;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Everything an editor sets on a moment of a hero's history (ADR-044). An update sends the whole entry with the version
 * it read; a new entry leaves {@code expectedVersion} out.
 *
 * @param happenedOn    when it happened; only an old look ({@code NEW_LOOK}) may leave it out, when no source gives
 *                      the day the hero was redrawn
 * @param datePrecision how much of {@code happenedOn} is known; a missing value means the day
 * @param patchVariantId the version the moment belongs to, when there is one
 * @param formerName    the replaced hero or the old name; required by {@code REPLACED} and {@code RENAMED} only
 */
public record HeroHistoryEntryCommand(
        @PositiveOrZero @Nullable Long expectedVersion,
        @NotNull HeroHistoryKind kind,
        @Nullable LocalDate happenedOn,
        @Nullable HeroHistoryDatePrecision datePrecision,
        @Nullable UUID patchVariantId,
        @Size(max = 80) @Nullable String formerName,
        @Size(max = 2048) @Nullable String sourceUrl,
        @NotEmpty @Size(max = 10) List<@Valid @NotNull Text> texts,
        @Size(max = HeroHistory.MAX_IMAGES) @Nullable List<@Valid @NotNull Image> images
) {

    /** The words of the moment in one locale. */
    public record Text(
            @NotBlank @Size(max = 16) String locale,
            @NotBlank @Size(max = 120) String title,
            @Size(max = 2000) @Nullable String body
    ) {
    }

    /**
     * A picture kept in media and a short label such as the skill it shows.
     *
     * @param skinKey the hero's skin the picture shows, when it shows one; the Wiki then names the picture after the
     *                skin in the reader's language, and the label is a note beside that name
     */
    public record Image(
            @NotNull UUID assetId,
            @Size(max = 80) @Nullable String label,
            @Size(max = 64) @Nullable String skinKey
    ) {
    }
}
