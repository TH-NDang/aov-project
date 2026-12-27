package com.wikiaov.platform;

import java.util.Collection;
import java.util.Comparator;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** A published revision of a warehouse entry, as far as its corrections are told from it. */
public interface CatalogSnapshot {
    UUID getOwnerId();

    long getRevisionNo();

    CatalogCause getCause();

    @Nullable
    UUID getEffectiveFromPatchVariantId();

    /**
     * The newest correction or translation of a snapshot for the same entry and patch, or the snapshot itself. A record
     * keeps pointing at the snapshot it was made for, whose name and picture may have been completed since.
     */
    static <R extends CatalogSnapshot> R corrected(R snapshot, Collection<R> published) {
        return published.stream()
                .filter(r -> r.getOwnerId().equals(snapshot.getOwnerId()) && r.getCause().revisesSource()
                        && Objects.equals(r.getEffectiveFromPatchVariantId(), snapshot.getEffectiveFromPatchVariantId())
                        && r.getRevisionNo() > snapshot.getRevisionNo())
                .max(Comparator.comparingLong(CatalogSnapshot::getRevisionNo)).orElse(snapshot);
    }
}
