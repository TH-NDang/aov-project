package com.wikiaov.patch;

import com.wikiaov.platform.PageSlice;
import java.util.List;
import java.util.UUID;

public interface PatchCatalog {
    PublishedPatch published(UUID patchId, String region, String locale);

    PublishedPatch publishedVariant(UUID patchId, UUID variantId, String region, String locale);

    PageSlice<PublishedPatch> list(String region, String locale, int page, int size);

    List<PatchReleaseReference> releases(String region);

    /**
     * The patches on the game's test server that have not come out in the market yet, newest first (ADR-052). A patch is
     * there from the day editors record for its test server until the market reaches it, published or not.
     */
    List<PublishedPatch> testServer(String region, String locale);

    /** One patch of {@link #testServer}; PATCH_NOT_FOUND when the variant is not on that list. */
    PublishedPatch testServerPatch(UUID variantId, String region, String locale);

    /** Whether a variant has a test server day, so what was recorded for it may be read before it is published. */
    boolean onTestServer(UUID variantId);
}
