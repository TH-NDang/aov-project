package com.wikiaov.patch;

import java.time.Instant;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.BinaryOperator;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/**
 * The patches the open regions have reached at one moment (ADR-016): in each ruleset, every patch up to the latest one
 * in effect in an open region of that ruleset. A published revision of a later patch belongs to a release that is still
 * scheduled, so readers of the current catalog do not see it yet; an observation without a patch counts as the start
 * of its ruleset. Catalogs use it to tell what is public now without choosing each entry's revision.
 */
public final class ReachedPatches {
    private final GameplayContexts contexts;
    private final Map<UUID, Long> latestByRuleset;
    private final Map<UUID, Long> ordinals = new HashMap<>();

    private ReachedPatches(GameplayContexts contexts, Map<UUID, Long> latestByRuleset) {
        this.contexts = contexts;
        this.latestByRuleset = latestByRuleset;
    }

    /** What the open regions have reached at {@code at}, read once for many checks. */
    public static ReachedPatches at(GameplayContexts contexts, Instant at) {
        Map<UUID, Long> latest = new HashMap<>();
        for (var context : contexts.active(at)) {
            latest.merge(context.rulesetId(), context.rulesetOrdinal(), Math::max);
        }

        return new ReachedPatches(contexts, latest);
    }

    /**
     * Whether an open region of {@code rulesetId} has reached {@code patchVariantId}, so readers can see an
     * observation of that patch now. A ruleset no open region uses has reached nothing.
     *
     * @param patchVariantId the patch the observation belongs to, or {@code null} for an observation without one
     */
    public boolean reached(UUID rulesetId, @Nullable UUID patchVariantId) {
        Long latest = latestByRuleset.get(rulesetId);
        if (latest == null) {
            return false;
        }

        return ordinal(patchVariantId) <= latest;
    }

    /**
     * The revision readers have now of every entry, by entry code: the latest reached patch of its ruleset that holds
     * one, and the last one published there. An entry only a later patch brings, as one still on the test server does
     * (ADR-052), is answered with the newest revision it has.
     */
    public <R extends PublishedRevision> List<R> current(Collection<R> published) {
        Comparator<R> reached = Comparator
                .comparing(r -> reached(r.getRulesetId(), r.getEffectiveFromPatchVariantId()));
        // Patches are ordered within a ruleset only; between rulesets the last publication wins.
        var newest = reached.thenComparingLong(r -> ordinal(r.getEffectiveFromPatchVariantId()))
                .thenComparingLong(PublishedRevision::getPublicationSequence);
        var played = reached.thenComparing(PublishedRevision::getPublishedAt);

        record Entry(
                UUID ownerId,
                UUID rulesetId
        ) {
        }
        var byRuleset = published.stream().collect(Collectors.toMap(r -> new Entry(r.getOwnerId(), r.getRulesetId()),
                Function.identity(), BinaryOperator.maxBy(newest)));
        return byRuleset.values().stream()
                .collect(Collectors.toMap(PublishedRevision::getOwnerId, Function.identity(),
                        BinaryOperator.maxBy(played)))
                .values().stream().sorted(Comparator.comparing(PublishedRevision::getCode)).toList();
    }

    private long ordinal(@Nullable UUID patchVariantId) {
        if (patchVariantId == null) {
            return 0;
        }
        return ordinals.computeIfAbsent(patchVariantId, id -> contexts.variant(id).rulesetOrdinal());
    }
}
