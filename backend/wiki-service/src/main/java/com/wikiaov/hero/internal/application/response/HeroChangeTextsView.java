package com.wikiaov.hero.internal.application.response;

/** What one write of translations did: how many it wrote, removed, and found already as sent. */
public record HeroChangeTextsView(
        int written,
        int removed,
        int unchanged
) {
}
