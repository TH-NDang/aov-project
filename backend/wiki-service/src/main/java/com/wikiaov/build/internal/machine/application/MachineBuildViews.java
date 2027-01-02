package com.wikiaov.build.internal.machine.application;

import com.wikiaov.build.internal.machine.domain.BuildPlace;
import com.wikiaov.build.internal.machine.domain.DamageKind;
import com.wikiaov.build.internal.machine.domain.ItemNote;
import com.wikiaov.build.internal.machine.domain.MadeBuild;
import com.wikiaov.build.internal.machine.domain.ReviewStatus;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** Responses for builds made by the machine (ADR-103). Names and icons come from the reference catalog by identifier. */
public final class MachineBuildViews {
    private MachineBuildViews() {
    }

    public record Run(
            UUID id,
            String code,
            UUID patchVariantId,
            String patchCode,
            String method,
            Instant madeAt,
            @Nullable String note,
            int waiting,
            int approved,
            int rejected,
            long version
    ) {
    }

    public record RunDetail(
            Run run,
            List<ItemNote> items,
            List<Build> builds
    ) {
    }

    /** {@code items} is the build as it stands in buying order; {@code made.picks} is what the machine chose. */
    public record Build(
            UUID id,
            UUID heroId,
            @Nullable String heroCode,
            DamageKind damageKind,
            BuildPlace place,
            ReviewStatus status,
            List<UUID> items,
            MadeBuild made,
            @Nullable String note,
            @Nullable Instant reviewedAt,
            long version
    ) {
    }

    /** What a review changed, with the run as it stands after it. */
    public record Reviewed(
            Run run,
            List<Build> builds
    ) {
    }

    /** The approved builds of a hero for the version being read, and the items they name; without any, no run. */
    public record HeroMachineBuilds(
            UUID heroId,
            String heroCode,
            @Nullable PublicRun run,
            List<ItemNote> items,
            List<PublicBuild> builds
    ) {
    }

    public record PublicRun(
            UUID patchVariantId,
            String patchCode,
            Instant madeAt
    ) {
    }

    public record PublicBuild(
            DamageKind damageKind,
            BuildPlace place,
            List<UUID> items,
            MadeBuild made
    ) {
    }
}
