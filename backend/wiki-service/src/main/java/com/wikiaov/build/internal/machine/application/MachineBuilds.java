package com.wikiaov.build.internal.machine.application;

import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.build.BuildReference;
import com.wikiaov.build.BuildReferenceKind;
import com.wikiaov.build.internal.application.BuildErrorCode;
import com.wikiaov.build.internal.application.BuildReferences;
import com.wikiaov.build.internal.machine.application.MachineBuildCommands.ApproveMachineBuilds;
import com.wikiaov.build.internal.machine.application.MachineBuildCommands.BuildVersion;
import com.wikiaov.build.internal.machine.application.MachineBuildCommands.ImportRun;
import com.wikiaov.build.internal.machine.application.MachineBuildCommands.ReviewMachineBuild;
import com.wikiaov.build.internal.machine.domain.ReviewStatus;
import com.wikiaov.build.internal.machine.persistence.MachineBuildRepository;
import com.wikiaov.build.internal.machine.persistence.MachineRunRepository;
import com.wikiaov.build.internal.machine.persistence.entity.MachineBuild;
import com.wikiaov.build.internal.machine.persistence.entity.MachineRun;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.patch.PatchVariantTitle;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.PageSlice;
import java.time.Clock;
import java.util.Collection;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Builds made by the machine for a version with too few real ones (ADR-103): a run is imported whole, every build of it
 * waits for an editor, and only an approved one is public. Reviews lock the run, whose version moves with each of them.
 */
@Service
public class MachineBuilds {
    private static final Sort LIST_ORDER = Sort.by(Sort.Order.desc("madeAt"), Sort.Order.asc("id"));
    private static final String AGGREGATE = "MACHINE_BUILD_RUN";

    private final MachineRunRepository runs;
    private final MachineBuildRepository builds;
    private final MachineRunReader reader;
    private final BuildReferences references;
    private final GameplayContexts contexts;
    private final CurrentActor actors;
    private final AuditLog audit;
    private final Clock clock;

    public MachineBuilds(MachineRunRepository runs, MachineBuildRepository builds, MachineRunReader reader,
            BuildReferences references, GameplayContexts contexts, CurrentActor actors, AuditLog audit, Clock clock) {
        this.runs = runs;
        this.builds = builds;
        this.reader = reader;
        this.references = references;
        this.contexts = contexts;
        this.actors = actors;
        this.audit = audit;
        this.clock = clock;
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    @Transactional(readOnly = true)
    public PageSlice<MachineBuildViews.Run> list(int page, int size) {
        var found = runs.findAll(PageRequest.of(page, size, LIST_ORDER));
        var counts = counts(found.getContent().stream().map(MachineRun::getId).toList());

        return new PageSlice<>(found.getContent().stream().map(run -> view(run, counts.get(run.getId()))).toList(),
                page, size, found.getTotalElements());
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    @Transactional(readOnly = true)
    public MachineBuildViews.RunDetail detail(UUID runId) {
        return detailOf(runs.findById(runId).orElseThrow(MachineBuilds::runNotFound));
    }

    @PreAuthorize("hasAuthority('hero:write')")
    @Transactional
    public MachineBuildViews.RunDetail importRun(ImportRun request) {
        UUID patchVariantId = variantOf(request.patchCode());
        var read = reader.read(request);
        if (runs.existsByCode(request.code())) {
            throw runExists(request.code());
        }

        var actor = actors.require();
        var now = clock.instant();
        var run = MachineRun.imported(request.code(), patchVariantId, request.method(), request.madeAt(),
                blankToNull(request.note()), read.items(), actor.issuer(), actor.subject(), now);
        try {
            runs.saveAndFlush(run);
        } catch (DataIntegrityViolationException exception) {
            throw runExists(request.code());
        }
        builds.saveAllAndFlush(read.builds().stream().map(build -> MachineBuild.waiting(run.getId(), build.heroId(),
                build.damageKind(), build.place(), build.made(), now)).toList());

        audit.record(new AuditEntry(actor, "MACHINE_BUILDS_IMPORTED", AGGREGATE, run.getId(), null, null,
                run.getVersion(), null, Map.of("code", run.getCode(), "builds", read.builds().size())));
        return detailOf(run);
    }

    /** Approving needs the right to publish, since an approved build is on the Wiki at once. */
    @PreAuthorize("hasAuthority('hero:publish')")
    @Transactional
    public MachineBuildViews.Reviewed review(UUID runId, UUID buildId, ReviewMachineBuild request) {
        requireItems(request.items());
        var run = runs.lockById(runId).orElseThrow(MachineBuilds::runNotFound);
        var build = builds.findByIdAndRunId(buildId, runId).orElseThrow(MachineBuilds::buildNotFound);
        requireVersion(build, request.expectedVersion());

        var actor = actors.require();
        var now = clock.instant();
        boolean changed = !build.getItems().equals(request.items());
        long before = run.getVersion();
        build.review(request.status(), request.items(), blankToNull(request.note()), actor.issuer(), actor.subject(),
                now);
        run.buildsReviewed(now);
        builds.flush();

        audit.record(new AuditEntry(actor, "MACHINE_BUILD_REVIEWED", AGGREGATE, runId, null, before, run.getVersion(),
                null, Map.of("buildId", buildId, "status", request.status().name(), "itemsChanged", changed)));
        return reviewed(run, List.of(build));
    }

    @PreAuthorize("hasAuthority('hero:publish')")
    @Transactional
    public MachineBuildViews.Reviewed approve(UUID runId, ApproveMachineBuilds request) {
        var run = runs.lockById(runId).orElseThrow(MachineBuilds::runNotFound);
        var expected = request.builds().stream()
                .collect(Collectors.toMap(BuildVersion::buildId, BuildVersion::expectedVersion,
                        (first, second) -> first));
        var found = builds.findByRunIdAndIdIn(runId, expected.keySet());
        if (found.size() < expected.size()) {
            throw buildNotFound();
        }
        found.forEach(build -> requireVersion(build, expected.get(build.getId())));

        var actor = actors.require();
        var now = clock.instant();
        long before = run.getVersion();
        found.forEach(build -> build.approve(actor.issuer(), actor.subject(), now));
        run.buildsReviewed(now);
        builds.flush();

        audit.record(new AuditEntry(actor, "MACHINE_BUILDS_APPROVED", AGGREGATE, runId, null, before, run.getVersion(),
                null, Map.of("builds", found.size())));
        return reviewed(run, found);
    }

    @PreAuthorize("hasAuthority('hero:write')")
    @Transactional
    public void delete(UUID runId, long expectedVersion) {
        var run = runs.lockById(runId).orElseThrow(MachineBuilds::runNotFound);
        if (run.getVersion() != expectedVersion) {
            throw versionConflict(run.getVersion());
        }

        var actor = actors.require();
        var counted = view(run, counts(List.of(runId)).get(runId));
        runs.delete(run);
        runs.flush();

        audit.record(new AuditEntry(actor, "MACHINE_BUILDS_DELETED", AGGREGATE, runId, null, expectedVersion, null,
                null, Map.of("code", run.getCode(), "approved", counted.approved())));
    }

    /** The one variant of the patch named by code; a run for a patch with several would not say whose numbers it used. */
    private UUID variantOf(String patchCode) {
        var variants = contexts.variantTitles().stream().filter(title -> title.patchCode().equals(patchCode))
                .map(PatchVariantTitle::variantId).distinct().toList();
        if (variants.size() != 1) {
            throw new ApiException(BuildErrorCode.BUILD_INVALID,
                    "Patch " + patchCode + (variants.isEmpty() ? " is unknown." : " has more than one variant."));
        }
        return variants.getFirst();
    }

    private void requireItems(List<UUID> items) {
        var known = references.byIds(BuildReferenceKind.ITEM, items);
        var unknown = items.stream().filter(id -> !known.containsKey(id)).map(UUID::toString).distinct().toList();
        if (!unknown.isEmpty()) {
            throw new ApiException(BuildErrorCode.BUILD_INVALID, "Unknown identifiers: " + unknown + ".",
                    Map.of("unknownIds", Map.of(BuildReferenceKind.ITEM.name(), unknown)));
        }
    }

    private static void requireVersion(MachineBuild build, long expected) {
        if (build.getVersion() != expected) {
            throw versionConflict(build.getVersion());
        }
    }

    private MachineBuildViews.RunDetail detailOf(MachineRun run) {
        var rows = builds.findByRunId(run.getId());
        var heroes = heroesOf(rows);
        var counts = new EnumMap<ReviewStatus, Long>(rows.stream().collect(
                Collectors.groupingBy(MachineBuild::getStatus, Collectors.counting())));

        return new MachineBuildViews.RunDetail(view(run, counts), run.getItems(),
                rows.stream().map(build -> view(build, heroes)).toList());
    }

    private MachineBuildViews.Reviewed reviewed(MachineRun run, List<MachineBuild> changed) {
        var heroes = heroesOf(changed);
        return new MachineBuildViews.Reviewed(view(run, counts(List.of(run.getId())).get(run.getId())),
                changed.stream().map(build -> view(build, heroes)).toList());
    }

    private Map<UUID, BuildReference> heroesOf(Collection<MachineBuild> rows) {
        return references.byIds(BuildReferenceKind.HERO, rows.stream().map(MachineBuild::getHeroId).toList());
    }

    private Map<UUID, Map<ReviewStatus, Long>> counts(Collection<UUID> runIds) {
        Map<UUID, Map<ReviewStatus, Long>> counts = new HashMap<>();
        if (!runIds.isEmpty()) {
            for (var count : builds.countByStatus(runIds)) {
                counts.computeIfAbsent(count.getRunId(), id -> new EnumMap<>(ReviewStatus.class))
                        .put(count.getStatus(), count.getBuilds());
            }
        }
        return counts;
    }

    private MachineBuildViews.Run view(MachineRun run, @Nullable Map<ReviewStatus, Long> counts) {
        Function<ReviewStatus, Integer> count = status -> counts == null
                ? 0
                : Math.toIntExact(counts.getOrDefault(status, 0L));
        return new MachineBuildViews.Run(run.getId(), run.getCode(), run.getPatchVariantId(),
                contexts.patchCode(run.getPatchVariantId()), run.getMethod(), run.getMadeAt(), run.getNote(),
                count.apply(ReviewStatus.WAITING), count.apply(ReviewStatus.APPROVED),
                count.apply(ReviewStatus.REJECTED), run.getVersion());
    }

    private static MachineBuildViews.Build view(MachineBuild build, Map<UUID, BuildReference> heroes) {
        var hero = heroes.get(build.getHeroId());
        return new MachineBuildViews.Build(build.getId(), build.getHeroId(), hero == null ? null : hero.code(),
                build.getDamageKind(), build.getPlace(), build.getStatus(), build.getItems(), build.getMade(),
                build.getNote(), build.getReviewedAt(), build.getVersion());
    }

    private static @Nullable String blankToNull(@Nullable String text) {
        return text == null || text.isBlank() ? null : text.strip();
    }

    private static ApiException runNotFound() {
        return new ApiException(BuildErrorCode.MACHINE_RUN_NOT_FOUND, "The run of machine builds was not found.");
    }

    private static ApiException buildNotFound() {
        return new ApiException(BuildErrorCode.BUILD_NOT_FOUND, "This build is not in the run.");
    }

    private static ApiException runExists(String code) {
        return new ApiException(BuildErrorCode.MACHINE_RUN_EXISTS, "A run with code " + code + " already exists.");
    }

    private static ApiException versionConflict(long current) {
        return new ApiException(BuildErrorCode.BUILD_VERSION_CONFLICT, "Someone else changed this first.",
                Map.of("currentVersion", current));
    }
}
