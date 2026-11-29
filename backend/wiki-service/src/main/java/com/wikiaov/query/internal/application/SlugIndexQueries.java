package com.wikiaov.query.internal.application;

import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.platform.PublicSlugSource;
import com.wikiaov.platform.PublicSlugs;
import com.wikiaov.platform.ReadModelCache;
import java.time.Clock;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;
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
    private final GameplayContexts contexts;
    private final Clock clock;

    public SlugIndexQueries(List<PublicSlugSource> sources, ReadModelCache cache, GameplayContexts contexts,
            Clock clock) {
        this.sources = sources;
        this.cache = cache;
        this.contexts = contexts;
        this.clock = clock;
    }

    public SlugIndex index() {
        // The key names the patch in effect in every open region: the catalogs list an entry once a region has reached
        // a patch it is published for, so a release that comes due is read afresh without waiting for the TTL.
        String key = contexts.active(clock.instant()).stream()
                .map(context -> context.rulesetId() + ":" + context.patchVariantId()).distinct().sorted()
                .collect(Collectors.joining(",", CACHE_KEY + ":", ""));
        return cache.read(ReadModelCache.Area.PUBLIC_CATALOGS, key, SlugIndex.class, this::load);
    }

    private SlugIndex load() {
        return new SlugIndex(sources.stream().flatMap(source -> source.publicSlugs().stream()).sorted(ORDER)
                .toList());
    }
}
