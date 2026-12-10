package com.wikiaov.hero.internal.release.application;

import com.wikiaov.hero.internal.history.domain.HeroHistoryDatePrecision;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** What editors send to record when a hero or a skin came out (ADR-053). */
public final class HeroReleaseCommands {
    private HeroReleaseCommands() {
    }

    /**
     * One release, new or corrected.
     *
     * @param datePrecision   how much of {@code releasedOn} is known; the day when absent
     * @param expectedVersion the version read before a correction; absent for a release not recorded yet
     */
    public record SaveReleaseCommand(
            @NotNull LocalDate releasedOn,
            @Nullable HeroHistoryDatePrecision datePrecision,
            @Nullable @Size(max = 2048) String sourceUrl,
            @Nullable @Size(max = 500) String note,
            @Nullable Long expectedVersion
    ) {
    }

    /**
     * Releases of many heroes and skins of one market at once, as collected from patch notes and official videos.
     *
     * @param replace whether a release already recorded is corrected; otherwise it is kept and counted as skipped
     */
    public record ImportReleasesCommand(
            boolean replace,
            @NotEmpty @Size(max = HeroReleases.MAX_IMPORT) List<@Valid @NotNull ImportedRelease> releases
    ) {
    }

    /** @param skinKey the skin; absent for the hero's own release */
    public record ImportedRelease(
            @NotNull UUID heroId,
            @Nullable @Size(max = 64) String skinKey,
            @NotNull LocalDate releasedOn,
            @Nullable HeroHistoryDatePrecision datePrecision,
            @Nullable @Size(max = 2048) String sourceUrl,
            @Nullable @Size(max = 500) String note
    ) {
    }
}
