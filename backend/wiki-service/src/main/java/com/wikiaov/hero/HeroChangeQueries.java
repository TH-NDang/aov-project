package com.wikiaov.hero;

import java.util.List;
import java.util.UUID;

public interface HeroChangeQueries {
    List<HeroChangeEntry> forVariant(UUID variantId, String locale);

    /**
     * The same changes for a patch on the game's test server (ADR-052). A hero the patch introduces has no public page
     * yet, so its entry carries the pictures of its newest draft.
     */
    List<HeroChangeEntry> onTestServer(UUID variantId, String locale);
}
