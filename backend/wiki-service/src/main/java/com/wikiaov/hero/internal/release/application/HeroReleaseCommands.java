package com.wikiaov.hero.internal.release.application;

import com.wikiaov.hero.internal.history.domain.HeroHistoryDatePrecision;
import com.wikiaov.hero.internal.release.domain.HeroReleaseSourceKind;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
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
     * @param sources         where it was read, the source the date rests on first; none when absent
     * @param reviewed        whether the editor has checked the date against its sources; it waits for review otherwise
     * @param expectedVersion the version read before a correction; absent for a release not recorded yet
     */
    public record SaveReleaseCommand(
            @NotNull LocalDate releasedOn,
            @Nullable HeroHistoryDatePrecision datePrecision,
            @Nullable @Size(max = HeroReleases.MAX_SOURCES) List<@Valid @NotNull SourceInput> sources,
            @Nullable @Size(max = 500) String note,
            boolean reviewed,
            @Nullable Long expectedVersion
    ) {
    }

    /**
     * A place a release was read.
     *
     * @param note what it shows, such as the title of a video or the section of the notes
     */
    public record SourceInput(
            @NotNull HeroReleaseSourceKind kind,
            @NotBlank @Size(max = 2048) String url,
            @Nullable @Size(max = 200) String note
    ) {
    }

    /**
     * Marks a release as checked against its sources, or sends it back to wait for review.
     *
     * @param expectedVersion the version the reviewer read
     */
    public record ReviewReleaseCommand(
            boolean reviewed,
            @NotNull Long expectedVersion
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

    /**
     * A collected release; it waits for review once recorded.
     *
     * @param skinKey the skin; absent for the hero's own release
     */
    public record ImportedRelease(
            @NotNull UUID heroId,
            @Nullable @Size(max = 64) String skinKey,
            @NotNull LocalDate releasedOn,
            @Nullable HeroHistoryDatePrecision datePrecision,
            @Nullable @Size(max = HeroReleases.MAX_SOURCES) List<@Valid @NotNull SourceInput> sources,
            @Nullable @Size(max = 500) String note
    ) {
    }
}
