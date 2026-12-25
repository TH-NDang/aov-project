package com.wikiaov.patch;

import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * One published revision of a catalog entry, with what tells whether readers have it now. The catalogs' repositories
 * read it for lists that go through every entry at once.
 */
public interface PublishedRevision {
    UUID getOwnerId();

    /** The code of the entry. */
    String getCode();

    UUID getRevisionId();

    UUID getRulesetId();

    /** The patch it takes effect with; null for an observation without one. */
    @Nullable
    UUID getEffectiveFromPatchVariantId();

    Instant getPublishedAt();

    long getPublicationSequence();
}
