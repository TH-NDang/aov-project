package com.wikiaov.query.internal.application;

import com.wikiaov.platform.TranslationCoverage;
import com.wikiaov.platform.TranslationCoverageSource;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;

/** Joins the translation coverage every catalog gives through {@link TranslationCoverageSource}. */
@Service
public class TranslationCoverageQueries {
    private final List<TranslationCoverageSource> sources;

    public TranslationCoverageQueries(List<TranslationCoverageSource> sources) {
        this.sources = sources;
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    public TranslationCoverageView coverage() {
        var entries = sources.stream().flatMap(source -> source.translationCoverage().stream())
                .sorted(Comparator.comparing(TranslationCoverage.Entry::area)).toList();

        var locales = entries.stream().flatMap(entry -> entry.fields().stream())
                .flatMap(field -> Stream.concat(field.written().stream(), field.copied().stream()))
                .distinct().sorted(TranslationCoverage.LOCALE_ORDER).toList();
        return new TranslationCoverageView(locales, entries);
    }
}
