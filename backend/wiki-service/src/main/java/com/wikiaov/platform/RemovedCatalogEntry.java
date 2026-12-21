package com.wikiaov.platform;

import java.util.UUID;

/**
 * An entry of a warehouse catalog that a recorded change removed from the game (ADR-065): as readers saw it at the
 * patch that removed it, with that patch.
 */
public record RemovedCatalogEntry<T>(
        T entry,
        UUID removedInPatchVariantId,
        String removedInPatchCode
) {
}
