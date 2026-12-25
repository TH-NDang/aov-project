package com.wikiaov.item.internal.application.response;

import org.jspecify.annotations.Nullable;

/**
 * An item the game removed before the first patch on record (ADR-083): its last known form and what is known of its
 * removal, such as the year.
 */
public record ArchivedItem(
        ItemView entry,
        @Nullable String removalSummary
) {
}
