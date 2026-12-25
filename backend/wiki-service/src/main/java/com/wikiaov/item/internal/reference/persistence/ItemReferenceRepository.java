package com.wikiaov.item.internal.reference.persistence;

import com.wikiaov.item.internal.catalog.persistence.entity.ItemRevision;
import com.wikiaov.patch.GameplayContext;
import com.wikiaov.platform.CatalogChanges.Kind;
import com.wikiaov.terminology.AdminReferenceProvider.Row;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

/** Reads compact localized references without loading gameplay or mutable entities. */
public interface ItemReferenceRepository extends Repository<ItemRevision, UUID>, ItemReferenceSelections {
    default List<Row> authoring(UUID rulesetId, Map<UUID, Long> ordinals) {
        return selectReferenceRows(rulesetId, ordinals, false, Long.MAX_VALUE);
    }

    default List<Row> published(GameplayContext context, Map<UUID, Long> ordinals) {
        return published(context, ordinals, true);
    }

    default List<Row> published(GameplayContext context, Map<UUID, Long> ordinals, boolean allowUnscoped) {
        var rows = selectReferenceRows(context.rulesetId(), ordinals, true, context.rulesetOrdinal(), allowUnscoped);

        var lifecycle = new HashMap<UUID, Lifecycle>();
        for (var fact : findLifecycle(context.rulesetId())) {
            if (ordinal(fact, ordinals) > context.rulesetOrdinal()
                    || !fact.getKinds().contains(Kind.ADDED) && !fact.getKinds().contains(Kind.REMOVED)) {
                continue;
            }

            lifecycle.merge(fact.getOwnerId(), fact,
                    (first, second) -> ordinal(first, ordinals) >= ordinal(second, ordinals) ? first : second);
        }

        return rows.stream().filter(row -> {
            var fact = lifecycle.get(row.id());
            return fact == null || !fact.getKinds().contains(Kind.REMOVED);
        }).toList();
    }

    /** Where a fact stands in its ruleset; a removal without a patch comes before every patch (ADR-083). */
    private static long ordinal(Lifecycle fact, Map<UUID, Long> ordinals) {
        UUID patch = fact.getPatchVariantId();
        return patch == null ? 0 : ordinals.getOrDefault(patch, Long.MAX_VALUE);
    }

    @Query("""
            select f.ownerId as ownerId, f.patchVariantId as patchVariantId, f.kinds as kinds
            from ItemPatchChange f where f.rulesetId = :rulesetId
            """)
    List<Lifecycle> findLifecycle(@Param("rulesetId") UUID rulesetId);

    interface Lifecycle {
        UUID getOwnerId();

        @Nullable
        UUID getPatchVariantId();

        List<Kind> getKinds();
    }
}
