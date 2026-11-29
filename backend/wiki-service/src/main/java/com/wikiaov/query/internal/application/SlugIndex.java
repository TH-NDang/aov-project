package com.wikiaov.query.internal.application;

import com.wikiaov.platform.PublicSlugs;
import java.util.List;

/**
 * Every public slug of the Wiki: one entry per public hero, item, arcana, spell, enchantment, term and mode, sorted by
 * kind, then code. Clients build the Wiki paths from these slugs and their own section words.
 */
public record SlugIndex(
        List<PublicSlugs.Entry> entries
) {
    public SlugIndex {
        entries = List.copyOf(entries);
    }
}
