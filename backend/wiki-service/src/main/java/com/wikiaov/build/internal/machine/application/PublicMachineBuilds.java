package com.wikiaov.build.internal.machine.application;

import com.wikiaov.build.BuildReferenceKind;
import com.wikiaov.build.internal.application.BuildErrorCode;
import com.wikiaov.build.internal.application.BuildReferences;
import com.wikiaov.build.internal.machine.domain.ItemNote;
import com.wikiaov.build.internal.machine.domain.ReviewStatus;
import com.wikiaov.build.internal.machine.persistence.MachineBuildRepository;
import com.wikiaov.build.internal.machine.persistence.MachineRunRepository;
import com.wikiaov.build.internal.machine.persistence.entity.MachineBuild;
import com.wikiaov.build.internal.machine.persistence.entity.MachineRun;
import com.wikiaov.build.internal.persistence.BuildRepository;
import com.wikiaov.build.internal.persistence.CaptureRepository;
import com.wikiaov.build.internal.persistence.entity.CaptureRow;
import com.wikiaov.patch.GameplayContext;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.patch.PatchVariantReference;
import com.wikiaov.platform.ApiException;
import java.time.Clock;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The approved machine builds a hero page shows (ADR-103): those of the latest version the page has reached. Real builds
 * win: once the market has a confirmed capture of the hero from that version or a later one, there are none to show.
 */
@Service
public class PublicMachineBuilds {
    private final MachineRunRepository runs;
    private final MachineBuildRepository builds;
    private final CaptureRepository captures;
    private final BuildRepository realBuilds;
    private final BuildReferences references;
    private final GameplayContexts contexts;
    private final Clock clock;

    public PublicMachineBuilds(MachineRunRepository runs, MachineBuildRepository builds, CaptureRepository captures,
            BuildRepository realBuilds, BuildReferences references, GameplayContexts contexts, Clock clock) {
        this.runs = runs;
        this.builds = builds;
        this.captures = captures;
        this.realBuilds = realBuilds;
        this.references = references;
        this.contexts = contexts;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public MachineBuildViews.HeroMachineBuilds heroBuilds(String heroCode, String region, @Nullable UUID seasonId,
            @Nullable UUID patchVariantId) {
        var hero = references.byCodes(BuildReferenceKind.HERO, List.of(heroCode)).get(heroCode);
        if (hero == null) {
            throw new ApiException(BuildErrorCode.BUILD_HERO_NOT_FOUND, "Hero " + heroCode + " was not found.");
        }
        var reading = contexts.resolveCatalog(region, clock.instant(), seasonId, patchVariantId);

        var approved = builds.findByHeroIdAndStatus(hero.id(), ReviewStatus.APPROVED).stream()
                .collect(Collectors.groupingBy(MachineBuild::getRunId));
        return latestReached(approved, reading)
                .filter(run -> !hasRealBuilds(hero.id(), region, run.ordinal()))
                .map(run -> new MachineBuildViews.HeroMachineBuilds(hero.id(), hero.code(),
                        new MachineBuildViews.PublicRun(run.run().getPatchVariantId(),
                                contexts.patchCode(run.run().getPatchVariantId()), run.run().getMadeAt()),
                        named(run.run(), approved.get(run.run().getId())),
                        approved.get(run.run().getId()).stream()
                                .sorted(Comparator.comparing((MachineBuild build) -> build.getMade().ownBuilds())
                                        .reversed().thenComparing(MachineBuild::getDamageKind)
                                        .thenComparing(MachineBuild::getPlace))
                                .map(build -> new MachineBuildViews.PublicBuild(build.getDamageKind(), build.getPlace(),
                                        build.getItems(), build.getMade()))
                                .toList()))
                .orElseGet(() -> new MachineBuildViews.HeroMachineBuilds(hero.id(), hero.code(), null, List.of(),
                        List.of()));
    }

    /** What the run says of the items these builds name, and nothing of the rest. */
    private static List<ItemNote> named(MachineRun run, List<MachineBuild> shown) {
        var ids = shown.stream().flatMap(build -> Stream.concat(build.getItems().stream(),
                build.getMade().namedItems())).collect(Collectors.toSet());
        return run.getItems().stream().filter(item -> ids.contains(item.itemId())).toList();
    }

    /** A run with where its version stands in the ruleset. */
    private record Placed(
            MachineRun run,
            long ordinal
    ) {
    }

    /** The run of the latest version the page has reached, and of two for one version the one made last. */
    private Optional<Placed> latestReached(Map<UUID, List<MachineBuild>> approved, GameplayContext reading) {
        if (approved.isEmpty()) {
            return Optional.empty();
        }
        return runs.findAllById(approved.keySet()).stream().flatMap(run -> {
            PatchVariantReference version = contexts.variant(run.getPatchVariantId());
            return version.rulesetId().equals(reading.rulesetId())
                    && version.rulesetOrdinal() <= reading.rulesetOrdinal()
                            ? Optional.of(new Placed(run, version.rulesetOrdinal())).stream()
                            : Optional.<Placed>empty().stream();
        }).max(Comparator.comparingLong(Placed::ordinal).thenComparing(placed -> placed.run().getMadeAt()));
    }

    private boolean hasRealBuilds(UUID heroId, String region, long ordinal) {
        var fresh = captures.confirmedWithHero(heroId).stream()
                .filter(capture -> capture.getRegionCode().equals(region)
                        && GameplayContexts.rulesetOrdinal(contexts, capture.getPatchVariantId()) >= ordinal)
                .map(CaptureRow::getId).toList();
        return !fresh.isEmpty() && !realBuilds.capturesWithBuilds(fresh, heroId).isEmpty();
    }
}
