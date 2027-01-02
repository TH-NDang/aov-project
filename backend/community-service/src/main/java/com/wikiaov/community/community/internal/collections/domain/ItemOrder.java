package com.wikiaov.community.community.internal.collections.domain;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** The order of a collection's items. */
public final class ItemOrder {
    private ItemOrder() {
    }

    /**
     * The order with {@code item} moved right before {@code before}, or to the end when that is null or not among them.
     * An item moved before itself stays where it is.
     */
    public static List<UUID> moved(List<UUID> order, UUID item, @Nullable UUID before) {
        if (item.equals(before)) {
            return List.copyOf(order);
        }

        var next = new ArrayList<>(order);
        next.remove(item);
        int at = before == null ? -1 : next.indexOf(before);
        next.add(at < 0 ? next.size() : at, item);

        return List.copyOf(next);
    }
}
