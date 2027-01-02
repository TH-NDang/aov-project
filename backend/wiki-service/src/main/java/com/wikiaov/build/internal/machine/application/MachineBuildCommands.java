package com.wikiaov.build.internal.machine.application;

import com.wikiaov.build.internal.machine.domain.BuildPlace;
import com.wikiaov.build.internal.machine.domain.DamageKind;
import com.wikiaov.build.internal.machine.domain.ItemNote;
import com.wikiaov.build.internal.machine.domain.Opponent;
import com.wikiaov.build.internal.machine.domain.ReviewStatus;
import com.wikiaov.platform.CatalogCodes;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** Requests for builds made by the machine (ADR-103). An imported run names every hero, item and patch by code. */
public final class MachineBuildCommands {
    private MachineBuildCommands() {
    }

    public record ImportRun(
            @NotBlank @Size(max = 120) @Pattern(regexp = CatalogCodes.PATTERN) String code,
            @NotBlank @Size(max = 120) String patchCode,
            @NotBlank @Size(max = 64) @Pattern(regexp = CatalogCodes.PATTERN) String method,
            @NotNull Instant madeAt,
            @Size(max = 2000) @Nullable String note,
            @NotNull @Size(max = 300) List<@Valid @NotNull ImportedItem> items,
            @NotNull @Size(min = 1, max = 600) List<@Valid @NotNull ImportedBuild> builds
    ) {
    }

    /** What the run knows of an item; {@code use} is a sentence for each locale it is written in. */
    public record ImportedItem(
            @NotBlank @Size(max = 120) String item,
            boolean fresh,
            ItemNote.@Nullable Part part,
            ItemNote.@Nullable Suits suits,
            ItemNote.@Nullable Guards guards,
            @NotNull @Size(min = 1, max = 10) Map<@Pattern(regexp = "[a-z]{2}-[A-Z]{2}") String, @NotBlank @Size(max = 300) String> use
    ) {
    }

    public record ImportedBuild(
            @NotBlank @Size(max = 64) String hero,
            @NotNull DamageKind damageKind,
            @NotNull BuildPlace place,
            @Valid @NotNull ImportedKit kit,
            @PositiveOrZero int ownBuilds,
            @NotNull @Size(max = 10) List<@NotBlank @Size(max = 64) String> like,
            @NotNull @Size(max = 6) List<@NotBlank @Size(max = 120) String> previous,
            @NotNull @Size(min = 6, max = 6) List<@Valid @NotNull ImportedPick> picks,
            @NotNull @Size(max = 10) List<@Valid @NotNull ImportedTrial> tries,
            @NotNull @Size(max = 10) List<@Valid @NotNull ImportedSwap> swaps
    ) {
    }

    public record ImportedKit(
            @Min(0) @Max(100) int basicShare,
            boolean ranged,
            boolean healthScales
    ) {
    }

    public record ImportedPick(
            @NotBlank @Size(max = 120) String item,
            boolean fresh,
            @PositiveOrZero int ownCount,
            @PositiveOrZero int ownTotal,
            @NotNull @Size(max = 10) List<@Valid @NotNull ImportedLikeUse> like,
            int damage,
            int toughness,
            @NotNull @Size(max = 10) List<@NotBlank @Size(max = 64) @Pattern(regexp = CatalogCodes.PATTERN) String> sources,
            @NotNull @Size(max = 10) List<@Valid @NotNull ImportedRunner> next,
            @Positive @Nullable Integer rankBefore,
            @Positive @Nullable Integer rankAfter
    ) {
    }

    public record ImportedLikeUse(
            @NotBlank @Size(max = 64) String hero,
            @PositiveOrZero int count,
            @Positive int total
    ) {
    }

    public record ImportedRunner(
            @NotBlank @Size(max = 120) String item,
            @Nullable Integer damage,
            @Nullable Integer toughness,
            @Min(0) @Max(100) @Nullable Integer share
    ) {
    }

    public record ImportedTrial(
            @NotBlank @Size(max = 120) String item,
            @NotBlank @Size(max = 120) String replaces,
            @Positive @Nullable Integer rankBefore,
            @Positive int rankAfter,
            int damage,
            int toughness
    ) {
    }

    public record ImportedSwap(
            @NotNull Opponent against,
            @NotBlank @Size(max = 120) String out,
            @NotBlank @Size(max = 120) String in,
            int damage,
            int toughness
    ) {
    }

    /** What an editor decides about one build: its six items in buying order and whether the Wiki may show it. */
    public record ReviewMachineBuild(
            @PositiveOrZero long expectedVersion,
            @NotNull ReviewStatus status,
            @NotNull @Size(min = 6, max = 6) List<@NotNull UUID> items,
            @Size(max = 1000) @Nullable String note
    ) {
    }

    /** Lets several builds of a run through as they stand, all or none. */
    public record ApproveMachineBuilds(
            @NotNull @Size(min = 1, max = 600) List<@Valid @NotNull BuildVersion> builds
    ) {
    }

    public record BuildVersion(
            @NotNull UUID buildId,
            @PositiveOrZero long expectedVersion
    ) {
    }
}
