package com.wikiaov.query.internal.application;

import com.wikiaov.platform.PublicSlugSource;
import com.wikiaov.platform.PublicSlugs;
import com.wikiaov.platform.ReadModelCache;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Service;

/**
 * The public slug index, joined from every catalog's {@link PublicSlugSource}. It is kept in the read-model cache; a
 * slug write records a {@code PUBLIC_SLUG} audit entry, which moves the cache epoch, so a change is read at once.
 */
@Service
public class SlugIndexQueries {
    private static final String CACHE_KEY = "slugs";
    private static final Comparator<PublicSlugs.Entry> ORDER = Comparator.comparing(PublicSlugs.Entry::kind)
            .thenComparing(PublicSlugs.Entry::code);

    private final List<PublicSlugSource> sources;
    private final ReadModelCache cache;

    public SlugIndexQueries(List<PublicSlugSource> sources, ReadModelCache cache) {
        this.sources = sources;
        this.cache = cache;
    }

    public SlugIndex index() {
        return cache.read(ReadModelCache.Area.PUBLIC_CATALOGS, CACHE_KEY, SlugIndex.class, this::load);
    }

    private SlugIndex load() {
        return new SlugIndex(sources.stream().flatMap(source -> source.publicSlugs().stream()).sorted(ORDER)
                .toList());
    }
}
