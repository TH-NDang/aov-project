package com.wikiaov.item;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** Where the in-game shop sells the items a patch touches (ADR-052). */
public interface ItemShopQueries {
    /**
     * The places by item, read from the newest published snapshot each item has for the patch. An item without a
     * snapshot of that patch, or whose snapshot records no place, is left out.
     */
    Map<UUID, List<ShopPlace>> ofPatch(UUID rulesetId, UUID patchVariantId);

    /** A place in one group of the shop, counted from 0; {@code variant} names the list that shows it, if not all do. */
    record ShopPlace(
            String categoryCode,
            @Nullable Integer row,
            @Nullable Integer column,
            @Nullable String variant
    ) {
    }
}
