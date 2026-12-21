package com.wikiaov.item.internal.change.application;

import com.wikiaov.item.ItemShopQueries;
import com.wikiaov.item.internal.catalog.persistence.ItemRevisionRepository;
import com.wikiaov.item.internal.catalog.persistence.entity.ItemRevision;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.BinaryOperator;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
class ItemPatchShop implements ItemShopQueries {
    private final ItemRevisionRepository revisions;

    ItemPatchShop(ItemRevisionRepository revisions) {
        this.revisions = revisions;
    }

    @Override
    public Map<UUID, List<ShopPlace>> ofPatch(UUID rulesetId, UUID patchVariantId) {
        // The snapshots a removal points at belong to an earlier patch: the item has no place in this one.
        var newest = revisions.publishedForChanges(rulesetId, patchVariantId).stream()
                .filter(revision -> patchVariantId.equals(revision.getEffectiveFromPatchVariantId()))
                .collect(Collectors.toMap(ItemRevision::getOwnerId, Function.identity(),
                        BinaryOperator.maxBy(Comparator.comparingLong(ItemRevision::getRevisionNo))));

        return newest.values().stream().filter(revision -> !revision.getGameplay().shopPositions().isEmpty())
                .collect(Collectors.toMap(ItemRevision::getOwnerId, ItemPatchShop::places));
    }

    private static List<ShopPlace> places(ItemRevision revision) {
        return revision.getGameplay().shopPositions().stream()
                .map(place -> new ShopPlace(place.categoryCode(), place.row(), place.column(), place.variant()))
                .toList();
    }
}
