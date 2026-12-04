package com.wikiaov.query.internal.application;

import com.wikiaov.platform.TranslationCoverage;
import java.util.List;

/**
 * How far catalog content is translated, for the Admin translation page.
 *
 * @param locales every locale some entry has text in, Vietnamese first, then English, then the others by tag
 * @param entries every entry readers can open, by area, then in each catalog's own order
 */
public record TranslationCoverageView(
        List<String> locales,
        List<TranslationCoverage.Entry> entries
) {
    public TranslationCoverageView {
        locales = List.copyOf(locales);
        entries = List.copyOf(entries);
    }
}
