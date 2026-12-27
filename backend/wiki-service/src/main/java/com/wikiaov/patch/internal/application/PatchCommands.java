package com.wikiaov.patch.internal.application;

import com.wikiaov.platform.CatalogCodes;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

public final class PatchCommands {
    private PatchCommands() {
    }

    public record CreateRegion(
            @NotBlank @Pattern(regexp = "[A-Z][A-Z0-9-]{1,15}") String code,
            @NotBlank @Size(max = 80) String displayName,
            @NotBlank @Size(max = 80) String productName,
            @NotBlank @Size(max = 16) String defaultLocale,
            @NotBlank @Size(max = 64) String timezone,
            boolean available
    ) {
    }

    public record Ruleset(
            @NotBlank @Pattern(regexp = "[A-Za-z0-9][A-Za-z0-9-]{0,63}") String code,
            @NotNull @Size(max = 4000) String description
    ) {
    }

    public record Assignment(
            @NotNull UUID rulesetId,
            @NotNull Instant validFrom,
            Instant validTo
    ) {
    }

    public record Translation(
            @NotBlank @Size(max = 16) String locale,
            @NotBlank @Size(max = 200) String title,
            @NotNull @Size(max = 20000) String summary,
            @Size(max = 100000) String description
    ) {
    }

    /**
     * A patch's display title in one locale; the code and the description stay as they are.
     *
     * @param summary the introduction in that locale; {@code null} keeps the one there is
     */
    public record Title(
            @NotBlank @Size(max = 16) String locale,
            @NotBlank @Size(max = 200) String title,
            @Nullable @Size(max = 20000) String summary
    ) {
    }

    public record Patch(
            @NotBlank @Pattern(regexp = CatalogCodes.PATTERN) @Size(max = 64) String code,
            @NotEmpty @Size(max = 30) List<@Valid Translation> translations
    ) {
    }

    public record Variant(
            @NotNull UUID rulesetId,
            @NotBlank @Size(max = 64) String variantCode,
            @Positive long rulesetOrdinal,
            UUID beforeVariantId
    ) {
    }

    public record SeasonPatch(
            @NotNull UUID seasonId,
            @NotNull UUID rulesetId,
            UUID beforeVariantId,
            @NotNull @Valid Patch patch
    ) {
    }

    public record VariantSeason(
            @NotNull UUID seasonId
    ) {
    }

    /** The day the game's test server opened the patch; {@code null} takes the patch off the test server (ADR-052). */
    public record TestServer(
            LocalDate openedOn
    ) {
    }

    public record Release(
            @NotNull UUID regionId,
            Instant effectiveAt,
            Instant announcedAt,
            @Size(max = 2000) String sourceUrl,
            UUID seasonId,
            LocalDate effectiveOn
    ) {
    }

    /**
     * Every market's release of one patch, replacing the ones recorded before. A market left out loses its release.
     * Editors usually give each market the same moment, since a patch reaches every market at once and only the local
     * clocks differ; a market that got it on another day keeps a moment of its own (2026-11-28).
     */
    public record ReleasePlan(
            @NotNull @Size(max = 16) List<@NotNull @Valid PlannedRelease> releases
    ) {
    }

    /** One market's release: an exact moment, or a calendar day of that market when the hour is not known. */
    public record PlannedRelease(
            @NotNull UUID regionId,
            Instant effectiveAt,
            LocalDate effectiveOn,
            @Size(max = 2000) String sourceUrl
    ) {
    }
}
